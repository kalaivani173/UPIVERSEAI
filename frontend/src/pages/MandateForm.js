import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileSignature, User, Calendar, IndianRupee,
  ArrowRight, CheckCircle, AlertCircle, Info
} from 'lucide-react';
import { mandateApi } from '../services/api';

const MandateForm = () => {
  const [formData, setFormData] = useState({
    payerVpa: '',
    payeeVpa: '',
    amount: '',
    startDate: '',
    endDate: '',
  });
  const [loading, setLoading] = useState(false);
  const [mandateResult, setMandateResult] = useState(null);
  const [error, setError] = useState(null);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  // Convert yyyy-MM-dd → ddMMyyyy for UPI XML format
  const formatDateForUPI = (dateStr) => {
    if (!dateStr) return '';
    const [y, m, d] = dateStr.split('-');
    return `${d}${m}${y}`;
  };

  const validateForm = () => {
    if (!formData.payerVpa.trim()) { setError('Payer VPA is required'); return false; }
    if (!formData.payeeVpa.trim()) { setError('Payee VPA is required'); return false; }
    if (!formData.payerVpa.includes('@')) { setError('Payer VPA must contain @ symbol'); return false; }
    if (!formData.payeeVpa.includes('@')) { setError('Payee VPA must contain @ symbol'); return false; }
    if (!formData.amount || parseFloat(formData.amount) <= 0) { setError('Valid max amount is required'); return false; }
    if (!formData.startDate) { setError('Start date is required'); return false; }
    if (!formData.endDate) { setError('End date is required'); return false; }
    if (new Date(formData.endDate) <= new Date(formData.startDate)) {
      setError('End date must be after start date');
      return false;
    }
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setMandateResult(null);

    if (!validateForm()) return;

    setLoading(true);
    try {
      const startDateUPI = formatDateForUPI(formData.startDate);
      const endDateUPI   = formatDateForUPI(formData.endDate);

      const response = await mandateApi.initiateMandate(
        formData.payerVpa,
        formData.payeeVpa,
        formData.amount,
        startDateUPI,
        endDateUPI
      );

      const txnId = typeof response.data === 'string' ? response.data.trim() : '';

      setMandateResult({
        success: true,
        txnId,
        message: `Mandate creation initiated! Transaction ID: ${txnId}`,
      });

      setFormData({ payerVpa: '', payeeVpa: '', amount: '', startDate: '', endDate: '' });

    } catch (err) {
      setMandateResult({
        success: false,
        message: 'Mandate request failed. Please check your inputs and try again.',
        error: err.response?.data || err.message,
      });
    } finally {
      setLoading(false);
    }
  };

  const sampleVpas = [
    { vpa: 'gank.01@pyr', role: 'payer', label: 'Click to use as Payer' },
    { vpa: 'nsccl@pye',   role: 'payee', label: 'Click to use as Payee' },
  ];

  // Today & one year later as default date helpers
  const today = new Date().toISOString().split('T')[0];
  const nextYear = new Date(new Date().setFullYear(new Date().getFullYear() + 1))
    .toISOString().split('T')[0];

  return (
    <div className="container">
      <div className="page-header">
        <h1 className="page-title">Create Mandate</h1>
        <p className="page-subtitle">
          Set up a UPI mandate to authorise recurring fund blocks
        </p>
      </div>

      <div className="grid grid-2" style={{ marginBottom: '30px' }}>

        {/* ── Mandate Form ── */}
        <div className="card" style={{ height: 'fit-content' }}>
          <h2 className="text-xl font-bold text-gray-800 mb-6 flex items-center">
            <FileSignature size={20} className="mr-2" />
            Mandate Details
          </h2>

          {/* Validation error */}
          {error && (
            <div className="alert alert-error">
              <AlertCircle size={16} style={{ marginRight: '8px' }} />
              {error}
            </div>
          )}

          {/* Result banner */}
          {mandateResult && (
            <div>
              <div className={`alert ${mandateResult.success ? 'alert-success' : 'alert-error'}`}>
                {mandateResult.success
                  ? <CheckCircle size={16} style={{ marginRight: '8px' }} />
                  : <AlertCircle  size={16} style={{ marginRight: '8px' }} />}
                {mandateResult.message}
              </div>

              {mandateResult.txnId && (
                <div style={{ marginTop: '10px', padding: '12px', backgroundColor: '#f8f9fa', borderRadius: '8px' }}>
                  <p style={{ margin: '0 0 6px 0', fontSize: '13px', color: '#555' }}>
                    <strong>Mandate Transaction Details:</strong>
                  </p>
                  <p style={{ margin: '0 0 4px 0', fontSize: '13px' }}>
                    <strong>Transaction ID:</strong>{' '}
                    <code style={{ fontSize: '12px', background: '#e9ecef', padding: '2px 6px', borderRadius: '4px' }}>
                      {mandateResult.txnId}
                    </code>
                  </p>
                  <Link
                    to={`/transactions/${mandateResult.txnId}`}
                    className="btn btn-sm"
                    style={{ marginTop: '8px', padding: '6px 12px', fontSize: '12px', textDecoration: 'none', display: 'inline-block' }}
                  >
                    View Transaction Logs
                  </Link>
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="payment-form">

            {/* Payer VPA */}
            <div className="form-group">
              <label className="form-label">
                <User size={15} style={{ marginRight: '6px' }} />
                Payer VPA
              </label>
              <input
                type="text" name="payerVpa"
                value={formData.payerVpa} onChange={handleInputChange}
                className="form-input" placeholder="e.g., gank.01@pyr" required
              />
            </div>

            {/* Payee VPA */}
            <div className="form-group">
              <label className="form-label">
                <User size={15} style={{ marginRight: '6px' }} />
                Payee VPA
              </label>
              <input
                type="text" name="payeeVpa"
                value={formData.payeeVpa} onChange={handleInputChange}
                className="form-input" placeholder="e.g., nsccl@pye" required
              />
            </div>

            {/* Max Amount */}
            <div className="form-group">
              <label className="form-label">
                Max Amount (₹)
              </label>
              <div className="amount-input">
                <span className="currency-symbol">₹</span>
                <input
                  type="number" name="amount"
                  value={formData.amount} onChange={handleInputChange}
                  className="form-input" placeholder="0.00"
                  step="0.01" min="1" required
                />
              </div>
              <p style={{ fontSize: '11px', color: '#888', marginTop: '4px' }}>
                Maximum block amount per execution (rule: MAX)
              </p>
            </div>

            {/* Date Row */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div className="form-group">
                <label className="form-label">
                  <Calendar size={15} style={{ marginRight: '6px' }} />
                  Start Date
                </label>
                <input
                  type="date" name="startDate"
                  value={formData.startDate} onChange={handleInputChange}
                  className="form-input" min={today} required
                />
              </div>
              <div className="form-group">
                <label className="form-label">
                  <Calendar size={15} style={{ marginRight: '6px' }} />
                  End Date
                </label>
                <input
                  type="date" name="endDate"
                  value={formData.endDate} onChange={handleInputChange}
                  className="form-input" min={formData.startDate || today} required
                />
              </div>
            </div>

            {/* Quick-fill dates */}
            <div style={{ marginBottom: '12px' }}>
              <button
                type="button"
                onClick={() => setFormData(p => ({ ...p, startDate: today, endDate: nextYear }))}
                style={{
                  fontSize: '12px', color: '#3b82f6', background: 'none',
                  border: '1px solid #3b82f6', borderRadius: '4px',
                  padding: '4px 10px', cursor: 'pointer'
                }}
              >
                Set 1-year mandate (today → next year)
              </button>
            </div>

            <button
              type="submit" className="btn"
              disabled={loading}
              style={{ width: '100%', marginTop: '8px', backgroundColor: '#7c3aed' }}
            >
              {loading ? (
                <>
                  <div className="spinner" style={{ width: '16px', height: '16px', marginRight: '8px' }} />
                  Initiating Mandate...
                </>
              ) : (
                <>
                  <ArrowRight size={16} style={{ marginRight: '8px' }} />
                  Create Mandate
                </>
              )}
            </button>
          </form>
        </div>

        {/* ── Info Panel ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>

          {/* Sample VPAs */}
          <div className="card" style={{ height: 'fit-content' }}>
            <h2 className="text-xl font-bold text-gray-800 mb-4">Sample VPAs</h2>
            <p style={{ fontSize: '13px', color: '#666', marginBottom: '12px' }}>
              Click to auto-fill a VPA:
            </p>
            {sampleVpas.map(({ vpa, role, label }) => (
              <div
                key={vpa}
                className="bank-item"
                onClick={() => setFormData(p => ({ ...p, [role === 'payer' ? 'payerVpa' : 'payeeVpa']: vpa }))}
                style={{ cursor: 'pointer', marginBottom: '8px' }}
              >
                <div className="bank-name">{vpa}</div>
                <div className="bank-details">{label}</div>
              </div>
            ))}
          </div>

          {/* How it works */}
          <div className="card" style={{ height: 'fit-content' }}>
            <h2 className="text-xl font-bold text-gray-800 mb-4" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Info size={18} /> How Mandate Works
            </h2>
            <ol style={{ paddingLeft: '18px', fontSize: '13px', color: '#555', lineHeight: '1.9' }}>
              <li><strong>ReqMandate</strong> sent from PayerPSP → UPI Switch</li>
              <li><strong>ReqAuthMandate</strong> forwarded to PayeePSP for verification</li>
              <li><strong>RespAuthMandate</strong> returned by PayeePSP with merchant info</li>
              <li><strong>ReqMandate (block)</strong> sent to RemitterBank to block funds</li>
              <li><strong>RespMandate</strong> returned by RemitterBank with approval</li>
              <li><strong>RespMandate (final)</strong> sent back to PayerPSP ✅</li>
              <li><strong>ReqMandateConfirmation</strong> sent to PayeePSP to confirm</li>
            </ol>
          </div>

          {/* Mandate fields summary */}
          <div className="card" style={{ height: 'fit-content', backgroundColor: '#faf5ff', border: '1px solid #e9d5ff' }}>
            <h2 style={{ fontSize: '14px', fontWeight: '700', color: '#7c3aed', marginBottom: '12px' }}>
              Mandate XML Fields
            </h2>
            <div style={{ fontSize: '12px', color: '#555', lineHeight: '1.8' }}>
              <div><strong>type</strong>: CREATE</div>
              <div><strong>blockFund</strong>: Y</div>
              <div><strong>recurrence</strong>: ASPRESENTED</div>
              <div><strong>amount.rule</strong>: MAX</div>
              <div><strong>revokeable</strong>: N</div>
              <div><strong>shareToPayee</strong>: Y</div>
              <div><strong>purpose</strong>: 76</div>
              <div><strong>initiationMode</strong>: 10</div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};

export default MandateForm;
