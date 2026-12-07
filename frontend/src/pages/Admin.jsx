import { useEffect, useState } from 'react';
import api from '../api';

const RESOURCES = {
  cities: {
    label: 'Cities',
    endpoint: '/api/cities',
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true },
      { name: 'country', label: 'Country', type: 'text', required: true },
      { name: 'nearestPort', label: 'Nearest Port', type: 'text', required: true },
      { name: 'roadCostPerKg', label: 'Road Cost / kg', type: 'number', step: 'any', required: true },
      { name: 'roadDays', label: 'Road Days', type: 'number', required: true },
      { name: 'lat', label: 'Latitude', type: 'number', step: 'any' },
      { name: 'lng', label: 'Longitude', type: 'number', step: 'any' },
    ],
  },
  countries: {
    label: 'Countries',
    endpoint: '/api/countries',
    fields: [
      { name: 'name', label: 'Country Name', type: 'text', required: true },
      { name: 'defaultCity', label: 'Default City', type: 'text', required: true },
      { name: 'aliases', label: 'Aliases (comma-separated)', type: 'array' },
    ],
  },
  currencies: {
    label: 'Currencies',
    endpoint: '/api/currencies',
    fields: [
      { name: 'code', label: 'Currency Code (3-letter)', type: 'text', required: true },
      { name: 'perUSD', label: 'Rate per 1 USD', type: 'number', step: 'any', required: true },
    ],
  },
  tariffs: {
    label: 'Tariffs',
    endpoint: '/api/tariffs',
    fields: [
      { name: 'hsCode', label: 'HS Code', type: 'text', required: true },
      { name: 'productName', label: 'Product Name', type: 'text', required: true },
      { name: 'destination', label: 'Destination Country', type: 'text', required: true },
      { name: 'dutyPercent', label: 'Duty %', type: 'number', step: 'any', required: true },
      { name: 'rules', label: 'Rules (comma-separated)', type: 'array' },
      { name: 'certificates', label: 'Certificates (comma-separated)', type: 'array' },
    ],
  },
  rates: {
    label: 'Rates',
    endpoint: '/api/rates',
    fields: [
      { name: 'originPort', label: 'Origin Port', type: 'text', required: true },
      { name: 'destinationPort', label: 'Destination Port', type: 'text', required: true },
      { name: 'mode', label: 'Mode', type: 'select', options: ['sea', 'air'], required: true },
      { name: 'pricePerKg', label: 'Price / kg', type: 'number', step: 'any', required: true },
      { name: 'transitDays', label: 'Transit Days', type: 'number', required: true },
      { name: 'riskNote', label: 'Risk Note', type: 'text' },
    ],
  },
};

function emptyForm(fields) {
  const obj = {};
  for (const f of fields) {
    obj[f.name] = f.type === 'select' ? f.options[0] : '';
  }
  return obj;
}

function toFormValues(item, fields) {
  const obj = {};
  for (const f of fields) {
    if (f.type === 'array') {
      obj[f.name] = Array.isArray(item[f.name]) ? item[f.name].join(', ') : '';
    } else {
      obj[f.name] = item[f.name] ?? '';
    }
  }
  return obj;
}

function toPayload(form, fields) {
  const payload = {};
  for (const f of fields) {
    const val = form[f.name];
    if (f.type === 'number') {
      payload[f.name] = Number(val);
    } else if (f.type === 'array') {
      payload[f.name] = String(val || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    } else {
      payload[f.name] = val;
    }
  }
  return payload;
}

function ResourceSection({ config }) {
  const { label, endpoint, fields } = config;
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(() => emptyForm(fields));
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setEditingId(null);
    setForm(emptyForm(fields));
    setError('');
    api.get(endpoint)
      .then((res) => setItems(res.data))
      .catch((err) => setError(err.response?.data?.message || `Failed to load ${label.toLowerCase()}`));
  }, [endpoint, label, fields]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const payload = toPayload(form, fields);
      if (editingId) {
        const { data } = await api.put(`${endpoint}/${editingId}`, payload);
        setItems((prev) => prev.map((it) => (it._id === editingId ? data : it)));
        setEditingId(null);
      } else {
        const { data } = await api.post(endpoint, payload);
        setItems((prev) => [...prev, data]);
      }
      setForm(emptyForm(fields));
    } catch (err) {
      const data = err.response?.data;
      setError(data?.message || data?.errors?.[0]?.msg || 'Save failed');
    }
  };

  const handleEdit = (item) => {
    setEditingId(item._id);
    setForm(toFormValues(item, fields));
    setError('');
  };

  const handleDelete = async (id) => {
    setError('');
    try {
      await api.delete(`${endpoint}/${id}`);
      setItems((prev) => prev.filter((it) => it._id !== id));
    } catch (err) {
      setError(err.response?.data?.message || 'Delete failed');
    }
  };

  return (
    <section>
      {error && <p className="error">{error}</p>}

      <form onSubmit={handleSubmit} className="admin-form">
        <div className="form-grid">
          {fields.map((f) => (
            <label key={f.name}>
              {f.label}
              {f.type === 'select' ? (
                <select
                  value={form[f.name]}
                  onChange={(e) => setForm({ ...form, [f.name]: e.target.value })}
                >
                  {f.options.map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              ) : (
                <input
                  type={f.type === 'number' ? 'number' : 'text'}
                  step={f.step}
                  value={form[f.name]}
                  onChange={(e) => setForm({ ...form, [f.name]: e.target.value })}
                  required={f.required}
                />
              )}
            </label>
          ))}
        </div>
        <div className="row-actions" style={{ marginTop: 4 }}>
          <button type="submit">{editingId ? `Update ${label.slice(0, -1)}` : `Add ${label.slice(0, -1)}`}</button>
          {editingId && (
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                setEditingId(null);
                setForm(emptyForm(fields));
              }}
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="admin-list">
        {items.map((item) => (
          <div key={item._id} className="shipment-item">
            <div className="admin-item-fields">
              {fields.map((f) => (
                <span key={f.name} className="muted">
                  <strong>{f.label}:</strong>{' '}
                  {Array.isArray(item[f.name]) ? item[f.name].join(', ') : String(item[f.name] ?? '')}
                </span>
              ))}
            </div>
            <div className="row-actions">
              <button type="button" className="btn-secondary" onClick={() => handleEdit(item)}>
                Edit
              </button>
              <button type="button" className="btn-danger" onClick={() => handleDelete(item._id)}>
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function EstimateSettingsSection() {
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    api.get('/api/estimate-settings')
      .then((res) => setItems(res.data))
      .catch((err) => setError(err.response?.data?.message || 'Failed to load estimate settings'));
  }, []);

  const updateField = (mode, field, value) => {
    setItems((prev) => prev.map((it) => (it.mode === mode ? { ...it, [field]: value } : it)));
  };

  const handleSave = async (item) => {
    setError('');
    setSavedMsg('');
    try {
      const { data } = await api.put(`/api/estimate-settings/${item.mode}`, {
        ratePerKgPerKm: Number(item.ratePerKgPerKm),
        speedKmPerDay: Number(item.speedKmPerDay),
        fixedDays: Number(item.fixedDays),
        rangePercent: Number(item.rangePercent),
        note: item.note || '',
      });
      setItems((prev) => prev.map((it) => (it.mode === item.mode ? data : it)));
      setSavedMsg(`Saved ${item.mode} estimate settings.`);
    } catch (err) {
      setError(err.response?.data?.message || 'Save failed');
    }
  };

  return (
    <section>
      {error && <p className="error">{error}</p>}
      {savedMsg && <p className="success">{savedMsg}</p>}
      {items.map((item) => (
        <div key={item.mode} className="shipment-item">
          <h3 style={{ marginTop: 0, textTransform: 'uppercase' }}>{item.mode}</h3>
          <div className="form-grid">
            <label>
              Rate / kg / km
              <input type="number" step="any" value={item.ratePerKgPerKm} onChange={(e) => updateField(item.mode, 'ratePerKgPerKm', e.target.value)} />
            </label>
            <label>
              Speed (km / day)
              <input type="number" step="any" value={item.speedKmPerDay} onChange={(e) => updateField(item.mode, 'speedKmPerDay', e.target.value)} />
            </label>
            <label>
              Fixed Days
              <input type="number" step="any" value={item.fixedDays} onChange={(e) => updateField(item.mode, 'fixedDays', e.target.value)} />
            </label>
            <label>
              Range %
              <input type="number" step="any" value={item.rangePercent} onChange={(e) => updateField(item.mode, 'rangePercent', e.target.value)} />
            </label>
            <label>
              Note
              <input type="text" value={item.note || ''} onChange={(e) => updateField(item.mode, 'note', e.target.value)} />
            </label>
          </div>
          <div className="row-actions">
            <button type="button" onClick={() => handleSave(item)}>Save {item.mode}</button>
          </div>
        </div>
      ))}
    </section>
  );
}

export default function Admin() {
  const [tab, setTab] = useState('cities');

  return (
    <div className="wide-card">
      <h2>Admin Console</h2>
      <p className="subtitle">Manage cities, countries, tariff rules, freight rates, and estimate settings.</p>

      <div className="tabs">
        {Object.entries(RESOURCES).map(([key, cfg]) => (
          <button
            key={key}
            type="button"
            className={`tab-btn ${tab === key ? 'active' : ''}`}
            onClick={() => setTab(key)}
          >
            {cfg.label}
          </button>
        ))}
        <button
          type="button"
          className={`tab-btn ${tab === 'estimate' ? 'active' : ''}`}
          onClick={() => setTab('estimate')}
        >
          Estimate Settings
        </button>
      </div>

      {tab === 'estimate' ? <EstimateSettingsSection /> : <ResourceSection config={RESOURCES[tab]} />}
    </div>
  );
}
