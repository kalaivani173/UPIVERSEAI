import { createContext, useContext, useState } from 'react'

const FeatureBuilderContext = createContext(null)

export function FeatureBuilderProvider({ children }) {
  const [currentStep,          setCurrentStep]          = useState(1)
  const [featureName,          setFeatureName]          = useState('')
  const [featureDescription,   setFeatureDescription]   = useState('')
  const [researchReport,       setResearchReport]       = useState('')
  const [canvas,               setCanvas]               = useState(null)
  const [comms,                setComms]                = useState(null)

  return (
    <FeatureBuilderContext.Provider value={{
      currentStep,          setCurrentStep,
      featureName,          setFeatureName,
      featureDescription,   setFeatureDescription,
      researchReport,       setResearchReport,
      canvas,               setCanvas,
      comms,                setComms,
    }}>
      {children}
    </FeatureBuilderContext.Provider>
  )
}

export function useFeatureBuilderContext() {
  const ctx = useContext(FeatureBuilderContext)
  if (!ctx) throw new Error('useFeatureBuilderContext must be used within FeatureBuilderProvider')
  return ctx
}
