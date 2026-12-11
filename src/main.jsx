import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { stageLabels, stages } from '../shared/stages.js';
import './styles.css';

const blankApplication = { company: '', role: '', stage: 'interesse' };
const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeStyle: 'short' });

async function request(path, method = 'GET', body) {
  const response = await fetch(`/api/applications${path}`, {
    method,
    ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  });
  if (!response.headers.get('Content-Type')?.includes('application/json')) {
    throw new Error('Não foi possível conectar à API.');
  }
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}

function StageOptions() {
  return stages.map(({ id, label }) => <option key={id} value={id}>{label}</option>);
}

function ApplicationForm({ createApplication }) {
  const dialog = useRef(null);
  const [values, setValues] = useState(blankApplication);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await createApplication(values);
      dialog.current.close();
    } catch (error) {
      setError(error.message);
    } finally {
      setSaving(false);
    }
  }

  return <>
    <button className="primary" onClick={() => {
      setValues(blankApplication);
      setError('');
      dialog.current.showModal();
    }}><span aria-hidden="true">＋</span> Nova candidatura</button>
    <dialog ref={dialog} aria-labelledby="new-title" onCancel={event => {
      if (saving) event.preventDefault();
    }}>
      <form onSubmit={submit}>
        <h2 id="new-title">Nova candidatura</h2>
        <label>Empresa<input required maxLength={120} value={values.company}
          onChange={event => setValues({ ...values, company: event.target.value })} /></label>
        <label>Cargo<input required maxLength={120} value={values.role}
          onChange={event => setValues({ ...values, role: event.target.value })} /></label>
        <label>Etapa<select value={values.stage}
          onChange={event => setValues({ ...values, stage: event.target.value })}><StageOptions /></select></label>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions">
          <button type="button" disabled={saving} onClick={() => dialog.current.close()}>Cancelar</button>
          <button className="primary" disabled={saving}>{saving ? 'Salvando…' : 'Salvar candidatura'}</button>
        </div>
      </form>
    </dialog>
  </>;
}

function ApplicationRow({ application, onChange }) {
  const { id, company, role, stage } = application;
  const [history, setHistory] = useState(null);
  const [showHistory, setShowHistory] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function openHistory() {
    setShowHistory(!showHistory);
    setError('');
    if (!showHistory) {
      setHistory(null);
      try {
        setHistory(await request(`/${id}/history`));
      } catch (error) {
        setError(error.message);
        setShowHistory(false);
      }
    }
  }

  async function changeStage(event) {
    setSaving(true);
    setError('');
    setShowHistory(false);
    try {
      onChange(await request(`/${id}/stage`, 'PATCH', { stage: event.target.value }));
    } catch (error) {
      setError(error.message);
    } finally {
      setSaving(false);
    }
  }

  return <li className="application">
    <div className="application-row">
      <div className="application-name">
        <span className="avatar" aria-hidden="true">{Array.from(company).slice(0, 2).join('').toUpperCase()}</span>
        <div><h3>{role}</h3><p>{company}</p></div>
      </div>
      <div className="row-controls">
        <select className={`stage stage-${stage}`} aria-label={`Etapa de ${role} em ${company}`}
          value={stage} onChange={changeStage} disabled={saving || (showHistory && history === null)}><StageOptions /></select>
        <button type="button" aria-expanded={showHistory} aria-controls={`history-${id}`}
          onClick={openHistory} disabled={saving || (showHistory && history === null)}>Histórico</button>
      </div>
    </div>
    {error && <p className="error" role="alert">{error}</p>}
    <div id={`history-${id}`} hidden={!showHistory}>
      {history ? <ol className="history">{history.map(({ stage, changed_at }, index) =>
        <li key={`${changed_at}-${index}`}><strong>{stageLabels[stage]}</strong>
          <time dateTime={changed_at}>{dateFormat.format(new Date(changed_at))}</time></li>
      )}</ol> : <p role="status">Carregando histórico…</p>}
    </div>
  </li>;
}

function App() {
  const [applications, setApplications] = useState([]);
  const [filter, setFilter] = useState('todas');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    request('').then(items => { if (active) setApplications(items); })
      .catch(error => { if (active) setError(error.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const visible = filter === 'todas' ? applications : applications.filter(item => item.stage === filter);

  async function createApplication(values) {
    const application = await request('', 'POST', values);
    setApplications(items => [application, ...items]);
    setFilter('todas');
  }

  return <main className="shell">
    <header className="heading">
      <div><h1>Candidaturas</h1><p>Acompanhe suas vagas e o andamento de cada processo.</p></div>
      {!loading && !error && <ApplicationForm createApplication={createApplication} />}
    </header>

    {loading && <p role="status">Carregando candidaturas…</p>}
    {error && <section className="notice"><p className="error" role="alert">{error}</p>
      <button onClick={() => window.location.reload()}>Tentar novamente</button></section>}
    {!loading && !error && <>
      <ul className="summary" aria-label="Candidaturas por etapa">
        {stages.map(({ id, label }) => <li key={id}>
          <button className="metric" aria-pressed={filter === id} onClick={() => setFilter(filter === id ? 'todas' : id)}>
            <span className={`dot stage-${id}`} aria-hidden="true" />
            <span>{label}</span>
            <strong>{applications.filter(item => item.stage === id).length}</strong>
          </button>
        </li>)}
      </ul>
      <section className="board" aria-labelledby="board-title">
        <div className="board-heading">
          <div><h2 id="board-title">Minhas vagas</h2>
            <p role="status">{visible.length} {visible.length === 1 ? 'candidatura' : 'candidaturas'}</p></div>
          <label className="filter">Filtrar etapa<select value={filter} onChange={event => setFilter(event.target.value)}>
            <option value="todas">Todas as etapas</option><StageOptions />
          </select></label>
        </div>
        {visible.length > 0 ? <ul className="applications">
          {visible.map(application => <ApplicationRow key={application.id} application={application}
            onChange={updated => setApplications(items => items.map(item => item.id === updated.id ? updated : item))} />)}
        </ul> : <p className="empty">{applications.length === 0
          ? 'Cadastre sua primeira vaga para acompanhar o processo.' : 'Nenhuma candidatura nesta etapa.'}</p>}
      </section>
    </>}
  </main>;
}

createRoot(document.getElementById('root')).render(<App />);
