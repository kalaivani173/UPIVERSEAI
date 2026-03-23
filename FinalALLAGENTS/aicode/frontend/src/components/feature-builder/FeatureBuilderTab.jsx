import { useState, useCallback, useEffect } from 'react'
import { FeatureBuilderProvider, useFeatureBuilderContext } from '@/contexts/FeatureBuilderContext'
import { FeatureToastProvider, useFeatureToast } from '@/hooks/useFeatureToast'
import { useSSEStream } from '@/hooks/useSSEStream'
import { FeatureToastContainer } from '@/components/feature-builder/ui/FeatureToast'
import FloatingAssistant from '@/components/feature-builder/FloatingAssistant'
import Stepper from '@/components/feature-builder/Stepper'
import ContextManager from '@/components/feature-builder/ContextManager'
import FeatureInput from '@/components/feature-builder/steps/FeatureInput'
import DeepResearch from '@/components/feature-builder/steps/DeepResearch'
import ProductCanvas from '@/components/feature-builder/steps/ProductCanvas'
import PrototypeStep from '@/components/feature-builder/steps/PrototypeStep'
import ProductComms from '@/components/feature-builder/steps/ProductComms'
import RBIGuidelines from '@/components/feature-builder/steps/RBIGuidelines'
import TechDeployment from '@/components/feature-builder/steps/TechDeployment'
import { featureApi } from '@/lib/featureApi'
import { fireConfetti, fireCelebration } from '@/components/feature-builder/ui/ConfettiCannon'
import { Brain, RefreshCw, Sparkles } from 'lucide-react'

/* ─── Inner component — uses both contexts ────────────────── */
function FeatureBuilderMain() {
  const {
    currentStep, setCurrentStep,
    featureName, setFeatureName,
    featureDescription, setFeatureDescription,
    researchReport, setResearchReport,
    canvas, setCanvas,
    comms, setComms,
  } = useFeatureBuilderContext()

  const toast = useFeatureToast()

  // SSE streaming hooks for long AI generation steps
  const researchStream = useSSEStream()
  const rbiStream      = useSSEStream()
  const deployStream   = useSSEStream()

  // Non-streaming loading state
  const [loading, setLoading]                     = useState(false)
  const [showContextManager, setShowContextManager] = useState(false)
  const [prototypeHtml, setPrototypeHtml]         = useState(null)
  const [guidelines, setGuidelines]               = useState('')
  const [deployment, setDeployment]               = useState('')

  /* ── Research stream completion ── */
  useEffect(() => {
    if (researchStream.isDone && researchStream.text) {
      setResearchReport(researchStream.text)
      toast.success('Deep research complete! Review the report below.', 5000)
    }
    if (researchStream.error) toast.error(`Research failed: ${researchStream.error}`)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [researchStream.isDone, researchStream.error])

  /* ── RBI stream completion ── */
  useEffect(() => {
    if (rbiStream.isDone && rbiStream.text) {
      setGuidelines(rbiStream.text)
      toast.success('Regulatory analysis complete!', 4000)
    }
    if (rbiStream.error) toast.error(`Regulatory analysis failed: ${rbiStream.error}`)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rbiStream.isDone, rbiStream.error])

  /* ── Deployment stream completion ── */
  useEffect(() => {
    if (deployStream.isDone && deployStream.text) {
      setDeployment(deployStream.text)
      toast.success('🚀 Deployment plan complete! Your product build journey is done!', 6000)
      setTimeout(() => fireCelebration(), 600)
    }
    if (deployStream.error) toast.error(`Deployment plan failed: ${deployStream.error}`)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deployStream.isDone, deployStream.error])

  /* ── Step 1 → 2: Feature submit + start research stream ── */
  const handleFeatureSubmit = ({ featureName: name, featureDescription: desc }) => {
    setFeatureName(name)
    setFeatureDescription(desc)
    setCurrentStep(2)
    toast.info('🔍 Starting deep AI research on your feature…')
    researchStream.startStream('/api/feature/research/stream', { featureName: name, featureDescription: desc })
  }

  /* ── Step 2 → 3: Research proceed → generate canvas ── */
  const handleResearchProceed = async () => {
    setCurrentStep(3)
    setLoading(true)
    setCanvas(null)
    try {
      const res = await featureApi.generateCanvas(featureName, featureDescription, researchReport || researchStream.text)
      setCanvas(res.data.canvas)
      toast.success('✨ Product canvas generated! Click any section to edit.', 4000)
      fireConfetti()
    } catch (err) {
      toast.error(err.response?.data?.error || 'Canvas generation failed. Check that the backend is running.')
    } finally {
      setLoading(false)
    }
  }

  /* ── Canvas field update ── */
  const handleCanvasUpdate = useCallback((key, value) => {
    setCanvas(prev => ({ ...prev, [key]: value }))
  }, [setCanvas])

  /* ── Step 3 → 4: Approve canvas ── */
  const handleCanvasApprove = () => {
    setCurrentStep(4)
    toast.success("Canvas approved! Now let's build a prototype.", 3000)
    fireConfetti()
  }

  /* ── Step 4: Generate prototype ── */
  const handleGeneratePrototype = async (feedback) => {
    setLoading(true)
    setPrototypeHtml(null)
    const desc = feedback
      ? `${featureDescription}\n\nFEEDBACK TO INCORPORATE:\n${feedback}`
      : featureDescription
    try {
      const res = await featureApi.generatePrototype(featureName, desc, canvas)
      setPrototypeHtml(res.data.html)
      toast.success('Interactive prototype is ready to preview!', 4000)
    } catch (err) {
      toast.error(err.response?.data?.error || 'Prototype generation failed.')
    } finally {
      setLoading(false)
    }
  }

  /* ── Step 4 → 5: Approve prototype ── */
  const handlePrototypeApprove = () => {
    setCurrentStep(5)
    toast.success('Prototype approved! Generating product communications…', 3000)
    fireConfetti()
  }

  /* ── Step 5: Generate comms ── */
  const handleGenerateComms = async () => {
    setLoading(true)
    setComms(null)
    try {
      const res = await featureApi.generateComms(featureName, featureDescription, canvas)
      setComms(res.data.comms)
      toast.success('All product communications generated!', 4000)
    } catch (err) {
      toast.error(err.response?.data?.error || 'Communications generation failed.')
    } finally {
      setLoading(false)
    }
  }

  /* ── Step 5 → 6: Proceed to RBI ── */
  const handleCommsProceed = () => { setCurrentStep(6) }

  /* ── Step 6: Trigger RBI streaming ── */
  const handleGenerateRBI = () => {
    setGuidelines('')
    toast.info('🛡️ Analyzing RBI & NPCI compliance requirements…')
    rbiStream.startStream('/api/feature/rbi/stream', { featureName, featureDescription, canvas })
  }

  /* ── Step 6 → 7: Proceed to deployment ── */
  const handleRBIProceed = () => { setCurrentStep(7) }

  /* ── Step 7: Trigger deployment streaming ── */
  const handleGenerateDeployment = () => {
    setDeployment('')
    toast.info('⚙️ Generating technical deployment plan…')
    deployStream.startStream('/api/feature/deployment/stream', { featureName, featureDescription, canvas })
  }

  /* ── Full restart ── */
  const handleRestart = () => {
    setCurrentStep(1)
    setFeatureName('')
    setFeatureDescription('')
    setResearchReport('')
    setCanvas(null)
    setPrototypeHtml(null)
    setComms(null)
    setGuidelines('')
    setDeployment('')
    researchStream.reset()
    rbiStream.reset()
    deployStream.reset()
    toast.info('Starting fresh — what are we building next?', 3000)
  }

  const researchLoading = researchStream.isStreaming && !researchStream.text
  const rbiLoading      = rbiStream.isStreaming && !rbiStream.text
  const deployLoading   = deployStream.isStreaming && !deployStream.text

  return (
    <div className="fb-module min-h-[600px] relative">

      {/* Sub-header for Feature Builder */}
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/20">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: 'linear-gradient(135deg,#E8762C,#f59e0b)' }}>
            <Sparkles size={14} className="text-white" />
          </div>
          <div className="leading-none">
            <p className="font-black text-gray-900 text-sm tracking-tight">Product Build Framework</p>
            <p className="text-gray-400 text-xs mt-0.5">AI-powered UPI feature development — 7 steps to ship</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setShowContextManager(true)}
            className="flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-brand-600 px-3 py-1.5 rounded-lg border border-gray-200 hover:border-brand-300 hover:bg-brand-50 transition-all duration-200">
            <Brain size={13} /> Context Files
          </button>
          {currentStep > 1 && (
            <button onClick={handleRestart}
              className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-700 font-medium px-3 py-1.5 rounded-lg hover:bg-gray-100 transition-all duration-200">
              <RefreshCw size={12} /> Start Over
            </button>
          )}
        </div>
      </div>

      {/* Context Manager Modal */}
      {showContextManager && <ContextManager onClose={() => setShowContextManager(false)} />}

      {/* Stepper */}
      <div className="mb-4">
        <Stepper currentStep={currentStep} />
      </div>

      {/* Step content */}
      <div className="min-h-[500px]">
        {currentStep === 1 && (
          <FeatureInput onSubmit={handleFeatureSubmit} loading={researchStream.isStreaming} />
        )}

        {currentStep === 2 && (
          <DeepResearch
            featureName={featureName}
            report={researchStream.text || researchReport}
            isStreaming={researchStream.isStreaming}
            loading={researchLoading}
            onProceed={handleResearchProceed}
            onRestart={handleRestart}
            proceedLoading={loading}
          />
        )}

        {currentStep === 3 && (
          <ProductCanvas
            featureName={featureName}
            canvas={canvas}
            loading={loading}
            onUpdate={handleCanvasUpdate}
            onApprove={handleCanvasApprove}
            researchReport={researchReport || researchStream.text}
          />
        )}

        {currentStep === 4 && (
          <PrototypeStep
            featureName={featureName}
            prototypeHtml={prototypeHtml}
            loading={loading}
            onGenerate={handleGeneratePrototype}
            onApprove={handlePrototypeApprove}
          />
        )}

        {currentStep === 5 && (
          <ProductComms
            featureName={featureName}
            comms={comms}
            loading={loading}
            onGenerate={handleGenerateComms}
            onProceed={handleCommsProceed}
          />
        )}

        {currentStep === 6 && (
          <RBIGuidelines
            featureName={featureName}
            guidelines={rbiStream.text || guidelines}
            isStreaming={rbiStream.isStreaming}
            loading={rbiLoading}
            onGenerate={handleGenerateRBI}
            onProceed={handleRBIProceed}
          />
        )}

        {currentStep === 7 && (
          <TechDeployment
            featureName={featureName}
            deployment={deployStream.text || deployment}
            isStreaming={deployStream.isStreaming}
            loading={deployLoading}
            onGenerate={handleGenerateDeployment}
          />
        )}
      </div>

      {/* Floating AI Assistant */}
      <FloatingAssistant />

      {/* Feature Builder Toast Notifications */}
      <FeatureToastContainer />
    </div>
  )
}

/* ─── Root export with providers ─────────────────────────── */
export default function FeatureBuilderTab() {
  return (
    <FeatureToastProvider>
      <FeatureBuilderProvider>
        <FeatureBuilderMain />
      </FeatureBuilderProvider>
    </FeatureToastProvider>
  )
}
