import React, { createContext, useContext, useState } from 'react';

const AppContext = createContext(null);

// Initial status for all 8 steps
const INITIAL_STATUS = { 1:'idle', 2:'idle', 3:'idle', 4:'idle', 5:'idle', 6:'idle', 7:'idle', 8:'idle' };

export function AppProvider({ children }) {
  const [currentStep, setCurrentStep]               = useState(1);
  const [selectedStep, setSelectedStep]             = useState(1);   // which panel is visible
  const [stepStatus, setStepStatus]                 = useState(INITIAL_STATUS); // idle|loading|done|error

  const [featureName, setFeatureName]               = useState('');
  const [featureDescription, setFeatureDescription] = useState('');
  const [researchReport, setResearchReport]         = useState('');
  const [canvas, setCanvas]                         = useState(null);
  const [comms, setComms]                           = useState(null);

  const [featureId, setFeatureId]                   = useState(null);
  const [completedSteps, setCompletedSteps]         = useState([]);

  const [guidelines, setGuidelines]                 = useState('');
  const [deployment, setDeployment]                 = useState('');
  const [prototypeHtml, setPrototypeHtml]           = useState(null);

  const [certification, setCertification]           = useState('');
  const [messageDumps, setMessageDumps]             = useState('');
  const [xsdSchema, setXsdSchema]                   = useState('');
  const [apiSpecs, setApiSpecs]                     = useState('');

  const [currentView, setCurrentView]               = useState('dashboard');
  const [executionCR, setExecutionCR]               = useState(null);

  // Helper to update a single step's status
  const setStatus = (step, status) =>
    setStepStatus(prev => ({ ...prev, [step]: status }));

  // Reset all state for a new feature
  const resetBuilder = () => {
    setCurrentStep(1);
    setSelectedStep(1);
    setStepStatus(INITIAL_STATUS);
    setFeatureName(''); setFeatureDescription('');
    setResearchReport(''); setCanvas(null); setComms(null);
    setGuidelines(''); setDeployment(''); setPrototypeHtml(null);
    setCertification(''); setMessageDumps(''); setXsdSchema(''); setApiSpecs('');
    setFeatureId(null); setCompletedSteps([]);
  };

  return (
    <AppContext.Provider value={{
      currentStep, setCurrentStep,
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
      certification, setCertification,
      messageDumps,  setMessageDumps,
      xsdSchema,     setXsdSchema,
      apiSpecs,      setApiSpecs,
      currentView, setCurrentView,
      executionCR, setExecutionCR,
      resetBuilder,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppContext must be used within AppProvider');
  return ctx;
}
