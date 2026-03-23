/**
 * Feature Builder API — calls the Node.js backend on port 3001
 * Proxied via Vite: /api/feature → http://localhost:3001
 */
import axios from 'axios'

const client = axios.create({ timeout: 180_000 })

export const featureApi = {
  research: (featureName, featureDescription) =>
    client.post('/api/feature/research', { featureName, featureDescription }),

  generateCanvas: (featureName, featureDescription, researchReport) =>
    client.post('/api/feature/canvas', { featureName, featureDescription, researchReport }),

  suggestField: (featureName, fieldKey, fieldLabel, currentValue, draft, researchReport) =>
    client.post('/api/feature/canvas/suggest', {
      featureName, fieldKey, fieldLabel, currentValue, draft, researchReport,
    }),

  generatePrototype: (featureName, featureDescription, canvas) =>
    client.post('/api/feature/prototype', { featureName, featureDescription, canvas }),

  generateComms: (featureName, featureDescription, canvas) =>
    client.post('/api/feature/comms', { featureName, featureDescription, canvas }),

  checkRBI: (featureName, featureDescription, canvas) =>
    client.post('/api/feature/rbi', { featureName, featureDescription, canvas }),

  generateDeployment: (featureName, featureDescription, canvas) =>
    client.post('/api/feature/deployment', { featureName, featureDescription, canvas }),

  chatbot: (featureName, question, faqContext, productDocExcerpt) =>
    client.post('/api/feature/chatbot', { featureName, question, faqContext, productDocExcerpt }),
}
