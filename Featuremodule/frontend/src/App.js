import React, { useState, useCallback, useEffect, useRef } from 'react';
import { AppProvider, useAppContext } from './context/AppContext';
import { ToastProvider, useToast } from './hooks/useToast';
import { useSSEStream } from './hooks/useSSEStream';
import { ToastContainer } from './components/ui/Toast';
import FloatingAssistant from './components/FloatingAssistant';
import BuildSidebar from './components/BuildSidebar';
import ContextManager from './components/ContextManager';
import FeatureInput from './components/steps/FeatureInput';
import DeepResearch from './components/steps/DeepResearch';
import ProductCanvas from './components/steps/ProductCanvas';
import PrototypeStep from './components/steps/PrototypeStep';
import ProductComms from './components/steps/ProductComms';
import RBIGuidelines from './components/steps/RBIGuidelines';
import TechDeployment from './components/steps/TechDeployment';
import ProductKit from './components/steps/ProductKit';
import FeatureDashboard from './components/dashboard/FeatureDashboard';
import { featureApi, featuresApi } from './services/api';
import { fireConfetti, fireCelebration } from './components/ui/ConfettiCannon';
import { Brain, LayoutDashboard, RefreshCw, MessageSquare } from 'lucide-react';
import ChangeExecutor from './components/execution/ChangeExecutor';

/* ─── Builder Page (parallel pipeline) ─────────────────── */
function BuilderPage() {
  const {
    selectedStep, setSelectedStep,
    stepStatus,   setStatus,
    featureName,  setFeatureName,
    featureDescription, setFeatureDescription,
    researchReport, setResearchReport,
    canvas,  setCanvas,
    comms,   setComms,
    featureId, setFeatureId,
    completedSteps, setCompletedSteps,
    guidelines,  setGuidelines,
    deployment,  setDeployment,
    prototypeHtml, setPrototypeHtml,
    setCurrentView,
    resetBuilder,
  } = useAppContext();

  const toast = useToast();
  const researchStream = useSSEStream();
  const rbiStream      = useSSEStream();
  const deployStream   = useSSEStream();

  const [loading, setLoading]                   = useState(false);
  const [showContextManager, setShowContextManager] = useState(false);

  // Refs to prevent double-triggering useEffect chains
  const canvasStartedRef   = useRef(false);
  const phase3StartedRef   = useRef(false);

  /* ── Auto-save ── */
  const saveToBackend = useCallback(async (extraFields = {}, stepJustCompleted = null) => {
    try {
      const newCompleted = stepJustCompleted
        ? [...new Set([...completedSteps, stepJustCompleted])]
        : completedSteps;
      const payload = {
        featureName, featureDescription,
        currentStep: selectedStep,
        completedSteps: newCompleted,
        canvas, researchReport, comms,
        guidelines, deployment, prototypeHtml,
        ...extraFields,
      };
      if (featureId) {
        await featuresApi.update(featureId, payload);
      } else {
        const res = await featuresApi.save(payload);
        setFeatureId(res.data.id);
      }
      if (stepJustCompleted) setCompletedSteps(newCompleted);
    } catch (err) {
      console.warn('Auto-save failed:', err.message);
    }
  }, [featureId, featureName, featureDescription, selectedStep, completedSteps,
      canvas, researchReport, comms, guidelines, deployment, prototypeHtml,
      setFeatureId, setCompletedSteps]);

  /* ──────────────────────────────────────────────────────── *
   *  PHASE 2: Generate Canvas once Research is done         *
   * ──────────────────────────────────────────────────────── */
  useEffect(() => {
    if (!researchStream.isDone || !researchStream.text) return;
    if (canvasStartedRef.current) return;
    canvasStartedRef.current = true;

    const report = researchStream.text;
    setResearchReport(report);
    setStatus(2, 'done');
    setCompletedSteps(prev => [...new Set([...prev, 2])]);
    toast.success('Deep research complete! Generating product canvas…', 4000);

    // Auto-start Canvas
    setStatus(3, 'loading');
    (async () => {
      try {
        const res = await featureApi.generateCanvas(featureName, featureDescription, report);
        setCanvas(res.data.canvas);
        setStatus(3, 'done');
        setCompletedSteps(prev => [...new Set([...prev, 3])]);
        fireConfetti();
        toast.success('Canvas ready! Launching all remaining steps in parallel…', 4000);
        saveToBackend({ canvas: res.data.canvas, researchReport: report }, 3);
      } catch (err) {
        setStatus(3, 'error');
        toast.error('Canvas generation failed: ' + (err.response?.data?.error || err.message));
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [researchStream.isDone]);

  useEffect(() => {
    if (researchStream.error) {
      setStatus(2, 'error');
      toast.error('Research failed: ' + researchStream.error);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [researchStream.error]);

  /* ──────────────────────────────────────────────────────── *
   *  PHASE 3: All remaining steps in parallel once Canvas   *
   *  is ready                                               *
   * ──────────────────────────────────────────────────────── */
  useEffect(() => {
    if (!canvas) return;
    if (phase3StartedRef.current) return;
    phase3StartedRef.current = true;

    // Step 4 — Prototype
    setStatus(4, 'loading');
    featureApi.generatePrototype(featureName, featureDescription, canvas)
      .then(res => {
        setPrototypeHtml(res.data.html);
        setStatus(4, 'done');
        setCompletedSteps(prev => [...new Set([...prev, 4])]);
        toast.success('Prototype ready!', 3000);
        saveToBackend({ prototypeHtml: res.data.html }, 4);
      })
      .catch(err => {
        setStatus(4, 'error');
        toast.error('Prototype failed: ' + (err.response?.data?.error || err.message));
      });

    // Step 5 — Product Comms
    setStatus(5, 'loading');
    featureApi.generateComms(featureName, featureDescription, canvas)
      .then(res => {
        setComms(res.data.comms);
        setStatus(5, 'done');
        setCompletedSteps(prev => [...new Set([...prev, 5])]);
        toast.success('Product comms ready!', 3000);
        saveToBackend({ comms: res.data.comms }, 5);
      })
      .catch(err => {
        setStatus(5, 'error');
        toast.error('Comms failed: ' + (err.response?.data?.error || err.message));
      });

    // Step 6 — RBI Guidelines (streaming)
    setStatus(6, 'loading');
    rbiStream.startStream('/api/feature/rbi/stream', { featureName, featureDescription, canvas });

    // Step 7 — Deployment (streaming)
    setStatus(7, 'loading');
    deployStream.startStream('/api/feature/deployment/stream', { featureName, featureDescription, canvas });

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canvas]);

  /* ── RBI stream done ── */
  useEffect(() => {
    if (rbiStream.isDone && rbiStream.text) {
      setGuidelines(rbiStream.text);
      setStatus(6, 'done');
      setCompletedSteps(prev => [...new Set([...prev, 6])]);
      toast.success('RBI regulatory analysis complete!', 3000);
      saveToBackend({ guidelines: rbiStream.text }, 6);
    }
    if (rbiStream.error) {
      setStatus(6, 'error');
      toast.error('RBI analysis failed: ' + rbiStream.error);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rbiStream.isDone, rbiStream.error]);

  /* ── Deployment stream done ── */
  useEffect(() => {
    if (deployStream.isDone && deployStream.text) {
      setDeployment(deployStream.text);
      setStatus(7, 'done');
      setCompletedSteps(prev => [...new Set([...prev, 7])]);
      toast.success('Deployment plan complete!', 3000);
      setTimeout(() => fireCelebration(), 600);
      saveToBackend({ deployment: deployStream.text }, 7);
    }
    if (deployStream.error) {
      setStatus(7, 'error');
      toast.error('Deployment plan failed: ' + deployStream.error);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deployStream.isDone, deployStream.error]);

  /* ──────────────────────────────────────────────────────── *
   *  Step 1 Submit — kick off the whole pipeline            *
   * ──────────────────────────────────────────────────────── */
  const handleFeatureSubmit = ({ featureName: name, featureDescription: desc }) => {
    canvasStartedRef.current  = false;
    phase3StartedRef.current  = false;

    setFeatureName(name);
    setFeatureDescription(desc);
    setStatus(1, 'done');
    setStatus(2, 'loading');
    setSelectedStep(2);  // auto-switch to research view
    setCompletedSteps([1]);

    toast.info('Pipeline started — generating all steps in parallel…');
    researchStream.startStream('/api/feature/research/stream', { featureName: name, featureDescription: desc });
    setTimeout(() => saveToBackend({ featureName: name, featureDescription: desc, currentStep: 2 }, 1), 500);
  };

  /* ── Manual canvas update (user edits) ── */
  const handleCanvasUpdate = useCallback((key, value) => {
    setCanvas(prev => ({ ...prev, [key]: value }));
  }, [setCanvas]);

  /* ── Manual regenerate prototype (user feedback) ── */
  const handleGeneratePrototype = async (feedback) => {
    setLoading(true);
    setPrototypeHtml(null);
    setStatus(4, 'loading');
    const desc = feedback ? `${featureDescription}\n\nFEEDBACK:\n${feedback}` : featureDescription;
    try {
      const res = await featureApi.generatePrototype(featureName, desc, canvas);
      setPrototypeHtml(res.data.html);
      setStatus(4, 'done');
      toast.success('Prototype regenerated!', 3000);
    } catch (err) {
      setStatus(4, 'error');
      toast.error(err.response?.data?.error || 'Prototype generation failed.');
    } finally {
      setLoading(false);
    }
  };

  /* ── Restart ── */
  const handleRestart = () => {
    researchStream.reset();
    rbiStream.reset();
    deployStream.reset();
    resetBuilder();
  };

  /* ── Render the selected step panel ── */
  const renderPanel = () => {
    switch (selectedStep) {
      case 1:
        return (
          <FeatureInput
            onSubmit={handleFeatureSubmit}
            loading={stepStatus[2] === 'loading'}
          />
        );
      case 2:
        return (
          <DeepResearch
            featureName={featureName}
            report={researchStream.text || researchReport}
            isStreaming={researchStream.isStreaming}
            loading={researchStream.isStreaming && !researchStream.text}
            onProceed={() => setSelectedStep(3)}
          />
        );
      case 3:
        return (
          <ProductCanvas
            featureName={featureName}
            canvas={canvas}
            loading={stepStatus[3] === 'loading'}
            onUpdate={handleCanvasUpdate}
            onApprove={() => setSelectedStep(4)}
          />
        );
      case 4:
        return (
          <PrototypeStep
            featureName={featureName}
            prototypeHtml={prototypeHtml}
            loading={loading || stepStatus[4] === 'loading'}
            onGenerate={handleGeneratePrototype}
            onApprove={() => setSelectedStep(5)}
          />
        );
      case 5:
        return (
          <ProductComms
            featureName={featureName}
            comms={comms}
            loading={stepStatus[5] === 'loading'}
            onGenerate={async () => {
              setStatus(5, 'loading');
              try {
                const res = await featureApi.generateComms(featureName, featureDescription, canvas);
                setComms(res.data.comms);
                setStatus(5, 'done');
              } catch (err) {
                setStatus(5, 'error');
                toast.error('Comms failed: ' + (err.response?.data?.error || err.message));
              }
            }}
            onProceed={() => setSelectedStep(6)}
          />
        );
      case 6:
        return (
          <RBIGuidelines
            featureName={featureName}
            guidelines={rbiStream.text || guidelines}
            isStreaming={rbiStream.isStreaming}
            loading={rbiStream.isStreaming && !rbiStream.text}
            onGenerate={() => {
              setStatus(6, 'loading');
              setGuidelines('');
              rbiStream.startStream('/api/feature/rbi/stream', { featureName, featureDescription, canvas });
            }}
            onProceed={() => setSelectedStep(7)}
          />
        );
      case 7:
        return (
          <TechDeployment
            featureName={featureName}
            deployment={deployStream.text || deployment}
            isStreaming={deployStream.isStreaming}
            loading={deployStream.isStreaming && !deployStream.text}
            onGenerate={() => {
              setStatus(7, 'loading');
              setDeployment('');
              deployStream.startStream('/api/feature/deployment/stream', { featureName, featureDescription, canvas });
            }}
            onProceed={() => setSelectedStep(8)}
          />
        );
      case 8:
        return <ProductKit featureName={featureName} />;
      default:
        return null;
    }
  };

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: '#f1f5f9' }}>
      {/* ── Left sidebar ── */}
      <BuildSidebar
        featureName={featureName}
        selectedStep={selectedStep}
        stepStatus={stepStatus}
        onSelect={setSelectedStep}
      />

      {/* ── Right content area ── */}
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        {/* Top bar */}
        <header
          className="flex items-center justify-between px-5 h-12 flex-shrink-0"
          style={{
            background: 'rgba(255,255,255,0.92)',
            backdropFilter: 'blur(16px)',
            borderBottom: '1px solid rgba(0,0,0,0.06)',
          }}
        >
          <div className="flex items-center gap-2">
            <button
              onClick={() => setCurrentView('dashboard')}
              className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-700
                         font-semibold px-3 py-1.5 rounded-lg hover:bg-gray-100 transition-all"
            >
              <LayoutDashboard size={13} /> Dashboard
            </button>
            <button
              onClick={() => setCurrentView('chatbot')}
              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-all"
              style={{ background: 'linear-gradient(135deg,#0b1628,#1e3a5f)', color: '#2dd4bf' }}
            >
              <MessageSquare size={13} /> NPCI Agent
            </button>
          </div>

          <div className="flex items-center gap-2">
            {showContextManager && <ContextManager onClose={() => setShowContextManager(false)} />}
            <button
              onClick={() => setShowContextManager(true)}
              className="flex items-center gap-1.5 text-xs font-semibold text-gray-600
                         px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 transition-all"
            >
              <Brain size={13} /> Context Files
            </button>
            {featureName && (
              <button
                onClick={handleRestart}
                className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-700
                           font-medium px-3 py-1.5 rounded-lg hover:bg-gray-100 transition-all"
              >
                <RefreshCw size={12} /> Start Over
              </button>
            )}
          </div>
        </header>

        {/* Step panel */}
        <main className="flex-1 overflow-y-auto">
          {renderPanel()}
        </main>
      </div>

      <FloatingAssistant />
      <ToastContainer />
    </div>
  );
}

/* ─── Root App — view switcher ─────────────────────────── */
function AppRoot() {
  const {
    currentView, setCurrentView,
    executionCR, setExecutionCR,
    setCurrentStep, setSelectedStep, setStatus,
    setFeatureName, setFeatureDescription,
    setResearchReport, setCanvas, setComms,
    setGuidelines, setDeployment,
    setPrototypeHtml, setFeatureId, setCompletedSteps,
    stepStatus,
  } = useAppContext();

  const handleLoadFeature = (feature) => {
    setFeatureId(feature.id);
    setFeatureName(feature.featureName || '');
    setFeatureDescription(feature.featureDescription || '');
    setResearchReport(feature.researchReport || '');
    setCanvas(feature.canvas || null);
    setComms(feature.comms || null);
    setGuidelines(feature.guidelines || '');
    setDeployment(feature.deployment || '');
    setPrototypeHtml(feature.prototypeHtml || null);

    const completed = feature.completedSteps || [];
    setCompletedSteps(completed);

    // Restore step statuses
    completed.forEach(s => setStatus(s, 'done'));

    const step = feature.currentStep || 1;
    setCurrentStep(step);
    setSelectedStep(step);
    setCurrentView('builder');
  };

  const handleNewFeature = () => {
    setFeatureId(null);
    setFeatureName('');
    setFeatureDescription('');
    setResearchReport('');
    setCanvas(null);
    setComms(null);
    setGuidelines('');
    setDeployment('');
    setPrototypeHtml(null);
    setCompletedSteps([]);
    setCurrentStep(1);
    setSelectedStep(1);
    setCurrentView('builder');
  };

  if (currentView === 'executor' && executionCR) {
    return (
      <ChangeExecutor
        cr={executionCR}
        onBack={() => setCurrentView('builder')}
      />
    );
  }

  if (currentView === 'builder') {
    return <BuilderPage />;
  }

  if (currentView === 'chatbot') {
    return (
      <div className="flex flex-col h-screen" style={{ background: '#0b1628' }}>
        {/* Minimal top bar */}
        <header
          className="flex items-center justify-between px-5 h-12 flex-shrink-0"
          style={{ background: 'rgba(11,22,40,0.95)', borderBottom: '1px solid rgba(255,255,255,0.06)' }}
        >
          <div className="flex items-center gap-3">
            <button
              onClick={() => setCurrentView('dashboard')}
              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-all"
              style={{ color: 'rgba(255,255,255,0.5)', hover: 'rgba(255,255,255,0.8)' }}
            >
              <LayoutDashboard size={13} /> Dashboard
            </button>
            <button
              onClick={() => setCurrentView('builder')}
              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-all"
              style={{ color: 'rgba(255,255,255,0.5)' }}
            >
              ← Builder
            </button>
          </div>
          <span className="text-xs font-bold" style={{ color: '#2dd4bf' }}>
            NPCI Agent — Chatbot UI
          </span>
          <div style={{ width: 120 }} />
        </header>
        {/* Chatbot iframe — full remaining height */}
        <iframe
          src="/chatbot.html"
          title="NPCI Agent Chatbot"
          className="flex-1 w-full border-0"
          style={{ minHeight: 0 }}
        />
      </div>
    );
  }

  return (
    <div>
      <FeatureDashboard onLoadFeature={handleLoadFeature} onNewFeature={handleNewFeature} />
      <ToastContainer />
    </div>
  );
}

/* ─── Root with providers ──────────────────────────────── */
export default function App() {
  return (
    <ToastProvider>
      <AppProvider>
        <AppRoot />
      </AppProvider>
    </ToastProvider>
  );
}
