import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';

const GUIDANCE_SECTIONS = [
  ['productAndCode', 'Product & HS Code'],
  ['exportRulesOrigin', 'Export Rules (Origin)'],
  ['importRulesDestination', 'Import Rules (Destination)'],
  ['restrictedOrSpecialGoods', 'Restricted or Special Goods'],
  ['registrationsAndPermits', 'Registrations & Permits'],
  ['documents', 'Required Documents'],
  ['packingAndLabels', 'Packing & Labels'],
  ['costsToExpect', 'Costs to Expect'],
  ['insurance', 'Insurance'],
  ['incoterms', 'Incoterms'],
  ['paymentAndCurrency', 'Payment & Currency'],
  ['routeAndTime', 'Route & Transit Time'],
  ['risksAndWarnings', 'Risks & Warnings'],
];

const SUPPORTED_UNITS = ['kg', 'tonne', 'lb', 'liter', 'barrel', 'm3'];
const LIQUID_UNITS = new Set(['liter', 'barrel', 'm3']);
const LB_TO_KG = 0.45359237;
const BARREL_TO_LITERS = 158.987294928;

function computeConvertedKg(qty, unit, density) {
  const q = Number(qty);
  if (!(q > 0)) return null;
  if (unit === 'kg') return q;
  if (unit === 'tonne') return q * 1000;
  if (unit === 'lb') return q * LB_TO_KG;
  const d = Number(density);
  if (LIQUID_UNITS.has(unit) && d >= 0.5 && d <= 2.0) {
    if (unit === 'liter') return q * d;
    if (unit === 'm3') return q * 1000 * d;
    if (unit === 'barrel') return q * BARREL_TO_LITERS * d;
  }
  return null;
}

function labelClass(label) {
  if (label === 'Verified') return 'badge-verified';
  if (label === 'Official data' || label === 'Your quote') return 'badge-official';
  if (label === 'Estimate' || label === 'Estimated total, unverified') return 'badge-estimate';
  return 'badge-na';
}

export default function NewShipment() {
  // Ask AI state
  const [aiText, setAiText] = useState('');
  const [known, setKnown] = useState({});
  const [editableKnown, setEditableKnown] = useState(null);
  const [round, setRound] = useState(0);
  const [aiQuestions, setAiQuestions] = useState([]);
  const [aiNeeds, setAiNeeds] = useState([]);
  const [hsOptions, setHsOptions] = useState([]);
  const [aiMessage, setAiMessage] = useState('');
  const [aiError, setAiError] = useState('');
  const [aiResult, setAiResult] = useState(null);
  const [aiSteps, setAiSteps] = useState([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [savingAi, setSavingAi] = useState(false);
  const [savedShipmentId, setSavedShipmentId] = useState(null);

  // Manual form state + autocomplete options
  const [cities, setCities] = useState([]);
  const [tariffs, setTariffs] = useState([]);
  const [form, setForm] = useState({
    hsCode: '',
    originCity: '',
    destinationCity: '',
    mode: 'sea',
    weight: '',
    goodsValue: '',
    freightQuote: '',
  });
  const [shipment, setShipment] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/api/cities').then((r) => setCities(r.data)).catch(() => {});
    api.get('/api/tariffs').then((r) => setTariffs(r.data)).catch(() => {});
  }, []);

  const clearAiFlow = () => {
    setKnown({});
    setEditableKnown(null);
    setRound(0);
    setAiQuestions([]);
    setAiNeeds([]);
    setHsOptions([]);
    setAiMessage('');
    setAiError('');
    setAiResult(null);
    setAiSteps([]);
    setSavedShipmentId(null);
  };

  const resetAi = () => {
    setAiText('');
    clearAiFlow();
  };

  const submitAsk = async (textToSend, isFollowUp = false, overrideKnown = null) => {
    if (!isFollowUp) {
      clearAiFlow();
    } else {
      setAiError('');
      setAiMessage('');
      setAiQuestions([]);
      setAiNeeds([]);
      setHsOptions([]);
      setEditableKnown(null);
      setAiResult(null);
      setSavedShipmentId(null);
    }

    const payloadKnown = isFollowUp ? (overrideKnown || known) : {};
    const payloadRound = isFollowUp ? round : 0;

    setAiLoading(true);
    try {
      const { data } = await api.post('/api/assistant/ask', {
        text: textToSend,
        known: payloadKnown,
        round: payloadRound,
      });
      if (data.steps) setAiSteps(data.steps);
      if (data.giveUp) {
        setAiMessage(data.message);
      } else if (data.needs && data.questions) {
        setKnown(data.known || payloadKnown);
        setAiNeeds(data.needs);
        setAiQuestions(data.questions);
        setHsOptions(data.hsOptions || []);
        setRound(payloadRound + 1);
        setAiText('');
      } else if (data.confirmRequired) {
        setKnown(data.known);
        setEditableKnown({ ...data.known });
      }
    } catch (err) {
      setAiError(err.response?.data?.message || 'AI not available, use the form below');
    } finally {
      setAiLoading(false);
    }
  };

  const handleAsk = (e) => {
    e.preventDefault();
    if (!aiText.trim()) return;
    const isFollowUp = aiQuestions.length > 0;
    submitAsk(aiText.trim(), isFollowUp);
  };

  const handlePickHs = (opt) => {
    const nextKnown = {
      ...known,
      hsCode: opt.code,
      hsDescription: opt.description,
      hsLabel: 'Matched by AI (please confirm)',
    };
    submitAsk(opt.code, true, nextKnown);
  };

  const handleConfirmCalculate = async () => {
    if (!editableKnown) return;
    setAiLoading(true);
    setAiError('');
    setSavedShipmentId(null);
    try {
      const { data } = await api.post('/api/assistant/ask', {
        text: 'confirm',
        known: editableKnown,
        confirm: true,
      });
      if (data.steps) setAiSteps(data.steps);
      setEditableKnown(null);
      setAiResult(data);
    } catch (err) {
      setAiError(err.response?.data?.message || 'AI not available, use the form below');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSaveAiShipment = async () => {
    if (!aiResult?.savedData || savedShipmentId || savingAi) return;
    const s = aiResult.savedData;
    setSavingAi(true);
    setAiError('');
    try {
      const payload = {
        productName: s.productName,
        hsCode: s.hsCode || 'UNVERIFIED',
        originCity: s.originCity,
        destinationCity: s.destinationCity,
        mode: s.mode,
        weight: s.weightKg,
        originalQuantity: s.originalQuantity,
        originalUnit: s.originalUnit,
        ...(s.density !== null && s.density !== undefined ? { density: s.density } : {}),
        goodsValue: s.goodsValue,
        currency: s.currency,
        ...(s.freightQuote ? { freightQuote: s.freightQuote } : {}),
        totalOverride: s.total,
        totalCurrency: s.totalCurrency,
        totalLabel: s.totalLabel,
        explanation: {
          savedData: aiResult.savedData,
          guidance: aiResult.guidance,
          guidanceError: aiResult.guidanceError,
          steps: aiResult.steps,
        },
      };
      const { data } = await api.post('/api/shipments', payload);
      setSavedShipmentId(data._id);
    } catch (err) {
      setAiError(err.response?.data?.message || 'Failed to save shipment');
    } finally {
      setSavingAi(false);
    }
  };

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setShipment(null);
    try {
      const payload = {
        ...form,
        weight: Number(form.weight),
        goodsValue: Number(form.goodsValue),
        ...(form.freightQuote ? { freightQuote: Number(form.freightQuote) } : {}),
      };
      const { data } = await api.post('/api/shipments', payload);
      setShipment(data);
    } catch (err) {
      const data = err.response?.data;
      setError(data?.message || data?.errors?.[0]?.msg || 'Failed to create shipment');
    }
  };

  const uniqueProducts = [...new Map(tariffs.map((t) => [t.hsCode, t.productName])).entries()];
  const saved = aiResult?.savedData;
  const guidance = aiResult?.guidance;
  const flags = guidance?.flags || {};
  const convertedKg = editableKnown
    ? computeConvertedKg(editableKnown.weight, editableKnown.weightUnit || 'kg', editableKnown.density)
    : null;

  return (
    <div className="wide-card">
      <div className="ai-box">
        <div className="ai-header">
          <div>
            <h2>Ask AI Assistant</h2>
            <p className="subtitle" style={{ marginBottom: 8 }}>
              Describe your shipment with product, origin city or country, destination city or country, mode, quantity with unit (kg, tonne, lb, liter, barrel, m3), and goods value with currency.
            </p>
          </div>
          <span className="badge-ai">AI Powered</span>
        </div>

        <form onSubmit={handleAsk}>
          <label>
            {aiQuestions.length > 0 ? 'Reply with the missing details' : 'Shipping Request'}
            <textarea
              rows={2}
              value={aiText}
              onChange={(e) => setAiText(e.target.value)}
              placeholder="e.g. 500 kg haldi from India to Dubai by sea, worth 1000 USD"
              required
            />
          </label>
          <div className="row-actions" style={{ marginTop: 0 }}>
            <button type="submit" disabled={aiLoading}>
              {aiLoading ? 'Working...' : aiQuestions.length > 0 ? 'Send Answer' : 'Ask'}
            </button>
            {(aiQuestions.length > 0 || editableKnown || aiResult || aiMessage || aiError) && (
              <button type="button" className="btn-ghost" onClick={resetAi}>
                Start Over
              </button>
            )}
          </div>
        </form>

        {aiError && <p className="error">{aiError}</p>}
        {aiMessage && <p className="error">{aiMessage}</p>}

        {aiQuestions.length > 0 && (
          <div className="followup-box">
            <div className="needs-row">
              {aiNeeds.map((n) => (
                <span key={n} className="badge-warn">Needs: {n}</span>
              ))}
            </div>
            <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
              {aiQuestions.map((q, i) => (
                <li key={i}><strong>{q}</strong></li>
              ))}
            </ul>
            {hsOptions.length > 0 && (
              <div className="row-actions" style={{ flexWrap: 'wrap', marginTop: 10 }}>
                {hsOptions.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    className="chip-btn"
                    onClick={() => handlePickHs(opt)}
                  >
                    {opt.code} — {opt.description}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {editableKnown && (
          <div className="followup-box">
            <p style={{ margin: '0 0 6px' }}><strong>I understood:</strong></p>
            {editableKnown.hsCode && (
              <p className="muted" style={{ margin: '0 0 10px' }}>
                <strong>HS Code:</strong> {editableKnown.hsCode} — {editableKnown.hsDescription}{' '}
                <span className="badge-estimate">{editableKnown.hsLabel || 'Matched by AI (please confirm)'}</span>
              </p>
            )}
            <div className="form-grid">
              <label>
                Product
                <input
                  value={editableKnown.productName || ''}
                  onChange={(e) => setEditableKnown({ ...editableKnown, productName: e.target.value })}
                />
              </label>
              <label>
                HS Code
                <input
                  value={editableKnown.hsCode || ''}
                  onChange={(e) => setEditableKnown({ ...editableKnown, hsCode: e.target.value })}
                />
              </label>
              <label>
                From
                <input
                  value={editableKnown.originCity || ''}
                  onChange={(e) => setEditableKnown({ ...editableKnown, originCity: e.target.value })}
                />
              </label>
              <label>
                To
                <input
                  value={editableKnown.destinationCity || ''}
                  onChange={(e) => setEditableKnown({ ...editableKnown, destinationCity: e.target.value })}
                />
              </label>
              <label>
                Mode
                <select
                  value={editableKnown.mode || 'sea'}
                  onChange={(e) => setEditableKnown({ ...editableKnown, mode: e.target.value })}
                >
                  <option value="sea">sea</option>
                  <option value="air">air</option>
                </select>
              </label>
              <label>
                Quantity
                <input
                  type="number"
                  step="any"
                  value={editableKnown.weight || ''}
                  onChange={(e) => setEditableKnown({ ...editableKnown, weight: Number(e.target.value) })}
                />
              </label>
              <label>
                Unit
                <select
                  value={editableKnown.weightUnit || 'kg'}
                  onChange={(e) => setEditableKnown({ ...editableKnown, weightUnit: e.target.value })}
                >
                  {SUPPORTED_UNITS.map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </label>
              {LIQUID_UNITS.has(editableKnown.weightUnit) && (
                <label>
                  Density (kg per liter) <span className="badge-estimate">Estimate, please confirm</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0.5"
                    max="2.0"
                    value={editableKnown.density ?? ''}
                    onChange={(e) => setEditableKnown({ ...editableKnown, density: Number(e.target.value) })}
                  />
                </label>
              )}
              <label>
                Goods Value
                <input
                  type="number"
                  step="any"
                  value={editableKnown.goodsValue || ''}
                  onChange={(e) => setEditableKnown({ ...editableKnown, goodsValue: Number(e.target.value) })}
                />
              </label>
              <label>
                Currency
                <input
                  value={editableKnown.currency || ''}
                  onChange={(e) => setEditableKnown({ ...editableKnown, currency: e.target.value.toUpperCase() })}
                />
              </label>
              <label>
                My freight quote (USD, optional)
                <input
                  type="number"
                  step="any"
                  value={editableKnown.freightQuote || ''}
                  onChange={(e) => setEditableKnown({ ...editableKnown, freightQuote: e.target.value })}
                  placeholder="Optional"
                />
              </label>
            </div>
            {convertedKg !== null && (
              <p className="muted" style={{ margin: '8px 0 0' }}>
                Converted weight used for freight: <strong>{convertedKg.toFixed(2)} kg</strong>
              </p>
            )}
            <div className="row-actions">
              <button type="button" onClick={handleConfirmCalculate} disabled={aiLoading}>
                {aiLoading ? 'Calculating...' : 'Confirm and calculate'}
              </button>
            </div>
          </div>
        )}

        {saved && (
          <div style={{ marginTop: 16 }}>
            {(flags.highValue || flags.restricted) && (
              <div className="warning-box" style={{ marginBottom: 12 }}>
                <strong>Attention:</strong>{' '}
                {flags.highValue && 'High-value goods flagged. '}
                {flags.restricted && 'Restricted/special-permit goods flagged. '}
                Please verify permits with customs and the destination authority before shipping.
              </div>
            )}

            <div className="result-box">
              <h3>From saved &amp; official data</h3>
              <p className="muted" style={{ marginTop: 0 }}>
                {saved.productName} | {saved.originCity} ({saved.originPort}) → {saved.destinationCity} ({saved.destinationPort}) | {saved.mode} | {saved.originalQuantity} {saved.originalUnit} ({saved.weightKg?.toFixed(2)} kg)
                {saved.density ? ` @ ${saved.density} kg/L` : ''} | Value: {saved.goodsValue} {saved.currency}
              </p>

              {saved.hsCode && (
                <p style={{ margin: '4px 0 8px' }}>
                  <strong>HS6:</strong> {saved.hsCode} — {saved.hsDescription || 'Official HS code'}{' '}
                  <span className="badge-estimate">{saved.hsLabel || 'Matched by AI (please confirm)'}</span>
                </p>
              )}

              {saved.portNotes?.length > 0 && (
                <p className="muted" style={{ margin: '4px 0 8px' }}>
                  {saved.portNotes.join(' ')}
                </p>
              )}

              <div className="stats-grid">
                <div className="stat-card">
                  <div className="stat-label">
                    Freight Cost <span className={labelClass(saved.freightLabel)}>{saved.freightLabel}</span>
                  </div>
                  <div className="stat-value">
                    {saved.freightMin !== null && saved.freightMax !== null
                      ? `${saved.freightMin}–${saved.freightMax} USD`
                      : saved.freightCostUSD !== null
                        ? `${saved.freightCostUSD} USD`
                        : 'Not available'}
                  </div>
                  {saved.freightFormula && <small className="muted">{saved.freightFormula}</small>}
                </div>

                <div className="stat-card">
                  <div className="stat-label">
                    Duty <span className={labelClass(saved.dutyLabel)}>{saved.dutyLabel}</span>
                  </div>
                  <div className="stat-value">
                    {saved.duty !== null ? `${saved.duty} ${saved.dutyCurrency}` : saved.dutyLabel}
                  </div>
                  {saved.dutySource && (
                    <small className="muted">
                      {saved.dutySource.rateType} •{' '}
                      {saved.dutySource.sourceUrl ? (
                        <a href={saved.dutySource.sourceUrl} target="_blank" rel="noreferrer">
                          {saved.dutySource.sourceName || 'Source'}
                        </a>
                      ) : (
                        saved.dutySource.sourceName
                      )}{' '}
                      ({saved.dutySource.dateChecked})
                    </small>
                  )}
                  {saved.dutyNote && <div className="muted" style={{ fontSize: 11 }}>{saved.dutyNote}</div>}
                </div>

                <div className="stat-card">
                  <div className="stat-label">
                    Total <span className={labelClass(saved.totalLabel)}>{saved.totalLabel}</span>
                  </div>
                  <div className="stat-value">
                    {saved.total !== null ? `${saved.total} ${saved.totalCurrency}` : 'Not calculated'}
                  </div>
                  {saved.missingParts?.length > 0 && (
                    <small className="muted">Missing: {saved.missingParts.join(', ')}</small>
                  )}
                </div>

                <div className="stat-card">
                  <div className="stat-label">
                    Transit <span className={labelClass(saved.freightLabel)}>{saved.freightLabel}</span>
                  </div>
                  <div className="stat-value">
                    {saved.transitDays !== null ? `${saved.transitDays} days` : 'Not available'}
                  </div>
                </div>
              </div>

              {saved.currencyNote && <p className="error">{saved.currencyNote}</p>}

              <p>
                <strong>Risk Note:</strong>{' '}
                {saved.riskNote || <span className="badge-na">Not available</span>}
              </p>
              <div>
                <strong>Rules:</strong>{' '}
                {saved.rules?.length ? (
                  <ul>{saved.rules.map((r, i) => <li key={i}>{r}</li>)}</ul>
                ) : (
                  <span className="badge-na">Not available</span>
                )}
              </div>
              <div style={{ marginTop: 8 }}>
                <strong>Certificates:</strong>{' '}
                {saved.certificates?.length ? (
                  <ul>{saved.certificates.map((c, i) => <li key={i}>{c}</li>)}</ul>
                ) : (
                  <span className="badge-na">Not available</span>
                )}
              </div>

              <div className="row-actions" style={{ marginTop: 14 }}>
                {savedShipmentId ? (
                  <span className="success">
                    Saved. <Link to="/shipments">View in My Shipments</Link>
                  </span>
                ) : (
                  <button type="button" onClick={handleSaveAiShipment} disabled={savingAi}>
                    {savingAi ? 'Saving...' : 'Save to My Shipments'}
                  </button>
                )}
              </div>
            </div>

            <div className="result-box">
              <h3>AI general guidance (please verify before shipping)</h3>
              {aiResult?.guidanceError && <p className="error">{aiResult.guidanceError}</p>}
              {guidance && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {GUIDANCE_SECTIONS.map(([key, title]) => {
                    const items = Array.isArray(guidance[key]) ? guidance[key] : [];
                    if (!items.length) return null;
                    return (
                      <details key={key} className="shipment-item" style={{ marginBottom: 0 }}>
                        <summary style={{ cursor: 'pointer', fontWeight: 600 }}>{title}</summary>
                        <ul>
                          {items.map((pt, i) => <li key={i}>{pt}</li>)}
                        </ul>
                      </details>
                    );
                  })}

                  {guidance.stepByStepChecklist && (
                    <details className="shipment-item" style={{ marginBottom: 0 }}>
                      <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Step-by-Step Checklist</summary>
                      {['beforeShipping', 'atOriginPort', 'inTransit', 'atDestination'].map((grp) => {
                        const arr = guidance.stepByStepChecklist[grp];
                        if (!Array.isArray(arr) || !arr.length) return null;
                        return (
                          <div key={grp} style={{ marginTop: 8 }}>
                            <strong>{grp}:</strong>
                            <ul>{arr.map((pt, i) => <li key={i}>{pt}</li>)}</ul>
                          </div>
                        );
                      })}
                    </details>
                  )}

                  {guidance.disclaimer && (
                    <p className="muted" style={{ marginTop: 6 }}>{guidance.disclaimer}</p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {aiSteps.length > 0 && (
          <div className="ai-steps">
            <small><strong>AI steps:</strong></small>
            {aiSteps.map((step, i) => (
              <span key={i} className="step-pill">✓ {step}</span>
            ))}
          </div>
        )}
      </div>

      <hr className="divider" />

      <h2>Manual Shipment Calculator</h2>
      <p className="subtitle">Or enter the exact shipment fields below.</p>
      {error && <p className="error">{error}</p>}
      <form onSubmit={handleSubmit}>
        <div className="form-grid">
          <label>
            HS Code
            <input
              name="hsCode"
              list="hs-options"
              value={form.hsCode}
              onChange={handleChange}
              placeholder="e.g. 091030"
              required
            />
          </label>
          <label>
            Origin City
            <input
              name="originCity"
              list="city-options"
              value={form.originCity}
              onChange={handleChange}
              placeholder="e.g. Mysore"
              required
            />
          </label>
          <label>
            Destination City
            <input
              name="destinationCity"
              list="city-options"
              value={form.destinationCity}
              onChange={handleChange}
              placeholder="e.g. Dubai"
              required
            />
          </label>
          <label>
            Mode
            <select name="mode" value={form.mode} onChange={handleChange}>
              <option value="sea">sea</option>
              <option value="air">air</option>
            </select>
          </label>
          <label>
            Weight (kg)
            <input name="weight" type="number" step="any" min="0.01" value={form.weight} onChange={handleChange} required />
          </label>
          <label>
            Goods Value (USD)
            <input name="goodsValue" type="number" step="any" min="0.01" value={form.goodsValue} onChange={handleChange} required />
          </label>
          <label>
            My freight quote (USD, optional)
            <input name="freightQuote" type="number" step="any" min="0.01" value={form.freightQuote} onChange={handleChange} placeholder="Optional" />
          </label>
        </div>

        <datalist id="city-options">
          {cities.map((c) => (
            <option key={c._id} value={c.name}>{c.name} ({c.country})</option>
          ))}
        </datalist>
        <datalist id="hs-options">
          {uniqueProducts.map(([code, name]) => (
            <option key={code} value={code}>{code} - {name}</option>
          ))}
        </datalist>

        <div>
          <button type="submit">Calculate &amp; Save Shipment</button>
        </div>
      </form>

      {shipment?.result && (
        <div className="result-box">
          <h3>Shipment Result</h3>
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-label">
                Freight Cost <span className={labelClass(shipment.result.freightLabel || 'Verified')}>{shipment.result.freightLabel || 'Verified'}</span>
              </div>
              <div className="stat-value">
                {shipment.result.freightMin != null && shipment.result.freightMax != null
                  ? `${shipment.result.freightMin}–${shipment.result.freightMax} USD`
                  : shipment.result.freightCost != null
                    ? `${shipment.result.freightCost} USD`
                    : 'Not available'}
              </div>
              {shipment.result.freightFormula && <small className="muted">{shipment.result.freightFormula}</small>}
            </div>
            <div className="stat-card">
              <div className="stat-label">
                Duty <span className={labelClass(shipment.result.dutyLabel || 'Verified')}>{shipment.result.dutyLabel || 'Verified'}</span>
              </div>
              <div className="stat-value">
                {shipment.result.duty != null ? `${shipment.result.duty} USD` : (shipment.result.dutyLabel || 'Not available')}
              </div>
              {shipment.result.dutyNote && <small className="muted">{shipment.result.dutyNote}</small>}
            </div>
            <div className="stat-card">
              <div className="stat-label">
                Total <span className={labelClass(shipment.result.totalLabel || 'Verified')}>{shipment.result.totalLabel || 'Verified'}</span>
              </div>
              <div className="stat-value">
                {shipment.result.total != null ? `${shipment.result.total} USD` : 'Not available'}
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-label">
                Transit <span className={labelClass(shipment.result.freightLabel || 'Verified')}>{shipment.result.freightLabel || 'Verified'}</span>
              </div>
              <div className="stat-value">
                {shipment.result.transitDays != null ? `${shipment.result.transitDays} days` : 'Not available'}
              </div>
            </div>
          </div>
          <p><strong>Risk Note:</strong> {shipment.result.riskNote}</p>
          <div>
            <strong>Rules:</strong>
            <ul>
              {(shipment.result.rules || []).map((r, i) => <li key={i}>{r}</li>)}
            </ul>
          </div>
          <div>
            <strong>Certificates:</strong>
            <ul>
              {(shipment.result.certificates || []).map((c, i) => <li key={i}>{c}</li>)}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
