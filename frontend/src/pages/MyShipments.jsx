import { useEffect, useState } from 'react';
import api from '../api';

export default function MyShipments() {
  const [shipments, setShipments] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [error, setError] = useState('');

  const loadShipments = async () => {
    try {
      const { data } = await api.get('/api/shipments');
      setShipments(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load shipments');
    }
  };

  useEffect(() => {
    loadShipments();
  }, []);

  const startEdit = (s) => {
    setEditingId(s._id);
    setEditForm({
      hsCode: s.hsCode || '',
      originCity: s.originCity || '',
      destinationCity: s.destinationCity || '',
      mode: s.mode || 'sea',
      weight: s.weight || '',
      goodsValue: s.goodsValue || '',
    });
    setError('');
  };

  const handleSave = async (id) => {
    setError('');
    try {
      const payload = {
        ...editForm,
        weight: Number(editForm.weight),
        goodsValue: Number(editForm.goodsValue),
      };
      const { data } = await api.put(`/api/shipments/${id}`, payload);
      setShipments((prev) => prev.map((s) => (s._id === id ? data : s)));
      setEditingId(null);
    } catch (err) {
      const data = err.response?.data;
      setError(data?.message || data?.errors?.[0]?.msg || 'Failed to update shipment');
    }
  };

  const handleDelete = async (id) => {
    setError('');
    try {
      await api.delete(`/api/shipments/${id}`);
      setShipments((prev) => prev.filter((s) => s._id !== id));
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete shipment');
    }
  };

  return (
    <div className="wide-card">
      <h2>My Shipments</h2>
      <p className="subtitle">Manage your saved quotes, track route updates, and review AI insights.</p>
      {error && <p className="error">{error}</p>}
      {shipments.length === 0 && <p className="muted">No shipments yet.</p>}

      {shipments.map((s) => (
        <div key={s._id} className="shipment-item">
          {editingId === s._id ? (
            <div className="edit-form">
              <div className="form-grid">
                <label>
                  HS Code
                  <input
                    value={editForm.hsCode}
                    onChange={(e) => setEditForm({ ...editForm, hsCode: e.target.value })}
                  />
                </label>
                <label>
                  Origin City
                  <input
                    value={editForm.originCity}
                    onChange={(e) => setEditForm({ ...editForm, originCity: e.target.value })}
                  />
                </label>
                <label>
                  Destination City
                  <input
                    value={editForm.destinationCity}
                    onChange={(e) => setEditForm({ ...editForm, destinationCity: e.target.value })}
                  />
                </label>
                <label>
                  Mode
                  <select
                    value={editForm.mode}
                    onChange={(e) => setEditForm({ ...editForm, mode: e.target.value })}
                  >
                    <option value="sea">sea</option>
                    <option value="air">air</option>
                  </select>
                </label>
                <label>
                  Weight (kg)
                  <input
                    type="number"
                    step="any"
                    value={editForm.weight}
                    onChange={(e) => setEditForm({ ...editForm, weight: e.target.value })}
                  />
                </label>
                <label>
                  Goods Value
                  <input
                    type="number"
                    step="any"
                    value={editForm.goodsValue}
                    onChange={(e) => setEditForm({ ...editForm, goodsValue: e.target.value })}
                  />
                </label>
              </div>
              <div className="row-actions">
                <button type="button" onClick={() => handleSave(s._id)}>Save</button>
                <button type="button" className="btn-ghost" onClick={() => setEditingId(null)}>Cancel</button>
              </div>
            </div>
          ) : (
            <>
              <div className="shipment-header">
                <strong>
                  {s.productName ? `${s.productName} ` : ''}(HS {s.hsCode}): {s.originCity} → {s.destinationCity} ({s.mode})
                </strong>
                <div style={{ display: 'flex', gap: 6 }}>
                  {s.explanation?.guidance && <span className="badge-ai">AI Guided</span>}
                  {s.routeChanged && <span className="badge-warn">Route changed</span>}
                </div>
              </div>

              <p className="muted" style={{ margin: '6px 0' }}>
                Quantity: {s.originalQuantity ?? s.weight} {s.originalUnit || 'kg'}
                {s.weightKg && s.originalUnit && s.originalUnit !== 'kg' ? ` (${s.weightKg.toFixed(2)} kg)` : ''}
                {' | '}Goods Value: {s.goodsValue} {s.currency || 'USD'}
              </p>

              {s.result && (
                <div className="stats-grid">
                  <div className="stat-card">
                    <div className="stat-label">Freight</div>
                    <div className="stat-value">
                      {s.result.freightCost != null ? `${s.result.freightCost} USD` : 'Not available'}
                    </div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-label">Duty</div>
                    <div className="stat-value">
                      {s.result.duty != null ? `${s.result.duty} ${s.currency || 'USD'}` : (s.result.dutyLabel || 'Not available')}
                    </div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-label">
                      Total {s.result.totalLabel && <span className="badge-estimate">{s.result.totalLabel}</span>}
                    </div>
                    <div className="stat-value">
                      {s.result.total != null ? `${s.result.total} ${s.result.totalCurrency || s.currency || 'USD'}` : 'Not calculated'}
                    </div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-label">Transit</div>
                    <div className="stat-value">
                      {s.result.transitDays != null ? `${s.result.transitDays} days` : 'Not available'}
                    </div>
                  </div>
                </div>
              )}

              {s.explanation?.summary && (
                <div className="result-box" style={{ marginTop: 10 }}>
                  <p style={{ margin: '0 0 8px' }}><strong>AI Summary:</strong> {s.explanation.summary}</p>
                  {s.explanation.warnings?.length > 0 && (
                    <div className="warning-box">
                      <strong>Warnings:</strong>
                      <ul>
                        {s.explanation.warnings.map((w, i) => <li key={i}>{w}</li>)}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              <div className="row-actions">
                <button type="button" className="btn-secondary" onClick={() => startEdit(s)}>Edit</button>
                <button type="button" className="btn-danger" onClick={() => handleDelete(s._id)}>Delete</button>
              </div>
            </>
          )}
        </div>
      ))}
    </div>
  );
}
