import axios from 'axios';

// ─── Feature Builder AI endpoints (long timeout for AI calls) ───
const api = axios.create({
  baseURL: '/api/feature',
  headers: { 'Content-Type': 'application/json' },
  timeout: 180000, // 3 min for long AI calls
});

export const featureApi = {
  research: (featureName, featureDescription) =>
    api.post('/research', { featureName, featureDescription }),

  generateCanvas: (featureName, featureDescription, researchReport) =>
    api.post('/canvas', { featureName, featureDescription, researchReport }),

  suggestField: (featureName, fieldKey, fieldLabel, currentContent, userEdit, researchReport) =>
    api.post('/canvas/suggest', { featureName, fieldKey, fieldLabel, currentContent, userEdit, researchReport }),

  generatePrototype: (featureName, featureDescription, canvas) =>
    api.post('/prototype', { featureName, featureDescription, canvas }),

  generateComms: (featureName, featureDescription, canvas) =>
    api.post('/comms', { featureName, featureDescription, canvas }),

  checkRBI: (featureName, featureDescription, canvas) =>
    api.post('/rbi', { featureName, featureDescription, canvas }),

  generateDeployment: (featureName, featureDescription, canvas) =>
    api.post('/deployment', { featureName, featureDescription, canvas }),

  generateCertification: (featureName, featureDescription, canvas, apiSpecs) =>
    api.post('/certification', { featureName, featureDescription, canvas, apiSpecs }),

  generateMessageDumps: (featureName, featureDescription, canvas, apiSpecs) =>
    api.post('/message-dumps', { featureName, featureDescription, canvas, apiSpecs }),

  generateXSD: (featureName, featureDescription, canvas, apiSpecs) =>
    api.post('/xsd', { featureName, featureDescription, canvas, apiSpecs }),

  remodifyXSD: (featureName, featureDescription, canvas, xsdSchema, comments) =>
    api.post('/xsd/remodify', { featureName, featureDescription, canvas, xsdSchema, comments }),

  exportToAgent: (exportPayload) =>
    api.post('/export', exportPayload),
};

// ─── Feature Store CRUD (short timeout for storage calls) ───
const featuresBase = axios.create({
  baseURL: '/api/features',
  headers: { 'Content-Type': 'application/json' },
  timeout: 10000,
});

export const featuresApi = {
  save:       (payload)      => featuresBase.post('/save', payload),
  list:       (params)       => featuresBase.get('/list', { params }),
  get:        (id)           => featuresBase.get(`/${id}`),
  update:     (id, payload)  => featuresBase.put(`/${id}`, payload),
  delete:     (id)           => featuresBase.delete(`/${id}`),
  addComment: (id, text)     => featuresBase.post(`/${id}/comment`, { text }),
  getHistory: (id)           => featuresBase.get(`/${id}/history`),
  restore:    (id, version)  => featuresBase.post(`/${id}/restore/${version}`),
};
