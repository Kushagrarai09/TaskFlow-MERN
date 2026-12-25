import { useEffect, useMemo, useState } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import {
  Activity, ArrowRight, CheckCircle2, Circle, ClipboardList, FolderKanban,
  LayoutDashboard, LogOut, Plus, Search, ShieldCheck, Trash2, UserRound, X
} from "lucide-react";
import api from "./api";

function AuthScreen({ onAuth }) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { data } = await api.post(`/auth/${mode}`, form);
      localStorage.setItem("taskflow_token", data.token);
      onAuth(data.user);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to authenticate. Check the API connection.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <div className="brand-mark"><ClipboardList size={23} /></div>
        <p className="eyebrow">WORK, ORGANIZED</p>
        <h1>{mode === "login" ? "Welcome back." : "Create your workspace."}</h1>
        <p className="muted">Plan projects, move work forward, and keep your team aligned.</p>
        <form onSubmit={submit} className="form-stack">
          {mode === "register" && <label>Your name<input required value={form.name} onChange={e => setForm({...form, name:e.target.value})} placeholder="Alex Morgan" /></label>}
          <label>Email address<input required type="email" value={form.email} onChange={e => setForm({...form, email:e.target.value})} placeholder="you@example.com" /></label>
          <label>Password<input required minLength="8" type="password" value={form.password} onChange={e => setForm({...form, password:e.target.value})} placeholder="At least 8 characters" /></label>
          {error && <div className="alert">{error}</div>}
          <button className="btn primary full" disabled={busy}>{busy ? "Please wait..." : mode === "login" ? "Sign in" : "Create account"} <ArrowRight size={16}/></button>
        </form>
        <p className="switch-auth">{mode === "login" ? "New to TaskFlow?" : "Already have an account?"} <button onClick={() => {setMode(mode === "login" ? "register" : "login");setError("");}}>{mode === "login" ? "Create an account" : "Sign in"}</button></p>
      </div>
      <div className="auth-aside"><div className="orb orb-one"/><div className="orb orb-two"/><div className="aside-content"><span className="pill"><Activity size={14}/> A calmer way to ship work</span><h2>Make progress<br/>visible.</h2><p>Bring projects, tasks and people together in one focused workspace.</p><div className="mini-board"><div className="mini-board-head"><span>Project overview</span><span className="live-dot">● Live</span></div><div className="mini-task"><i className="dot violet"/> Product roadmap <span>Done</span></div><div className="mini-task"><i className="dot amber"/> API integration <span>In progress</span></div><div className="mini-task"><i className="dot green"/> QA checklist <span>Next up</span></div></div></div></div>
    </div>
  );
}

function AppShell({ user, onLogout }) {
  const [projects, setProjects] = useState([]);
  const [selected, setSelected] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [summary, setSummary] = useState({projects:0,totalTasks:0,completed:0,inProgress:0,todo:0});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showProject, setShowProject] = useState(false);
  const [showTask, setShowTask] = useState(false);
  const [projectForm, setProjectForm] = useState({name:"",description:""});
  const [taskForm, setTaskForm] = useState({title:"",description:"",priority:"medium"});
  const [query, setQuery] = useState("");
  const [view, setView] = useState("overview");
  const navigate = useNavigate();

  async function loadProjects() {
    const {data} = await api.get("/projects");
    setProjects(data.projects);
    if (selected) {
      const current = data.projects.find(p => p._id === selected._id);
      setSelected(current || null);
    }
  }
  async function loadSummary() {
    const {data} = await api.get("/dashboard/summary");
    setSummary(data.summary);
  }
  async function loadTasks(project) {
    if (!project) {setTasks([]);return;}
    const {data} = await api.get(`/projects/${project._id}/tasks`);
    setTasks(data.tasks);
  }
  async function refresh() {
    setError("");
    try { await Promise.all([loadProjects(), loadSummary()]); }
    catch (err) { setError(err.response?.data?.message || "Could not load workspace data."); }
    finally { setLoading(false); }
  }
  useEffect(() => { refresh(); }, []);
  useEffect(() => { if (selected) loadTasks(selected).catch(() => setError("Could not load tasks.")); }, [selected?._id]);

  async function createProject(e) {
    e.preventDefault();
    try {
      const {data} = await api.post("/projects", projectForm);
      setProjects([data.project,...projects]); setSelected(data.project);
      setProjectForm({name:"",description:""}); setShowProject(false); setView("project");
      await loadSummary();
    } catch(err) { setError(err.response?.data?.message || "Project creation failed."); }
  }
  async function createTask(e) {
    e.preventDefault();
    if (!selected) return;
    try {
      await api.post(`/projects/${selected._id}/tasks`, taskForm);
      setTaskForm({title:"",description:"",priority:"medium"}); setShowTask(false);
      await Promise.all([loadTasks(selected),loadSummary()]);
    } catch(err) { setError(err.response?.data?.message || "Task creation failed."); }
  }
  async function changeStatus(task, status) {
    try { await api.patch(`/tasks/${task._id}`, {status}); await Promise.all([loadTasks(selected),loadSummary()]); }
    catch(err) { setError(err.response?.data?.message || "Could not update task."); }
  }
  async function deleteTask(task) {
    if (!window.confirm(`Delete "${task.title}"?`)) return;
    try { await api.delete(`/tasks/${task._id}`); await Promise.all([loadTasks(selected),loadSummary()]); }
    catch(err) { setError(err.response?.data?.message || "Could not delete task."); }
  }
  async function deleteProject(project) {
    if (!window.confirm(`Delete project "${project.name}" and all its tasks?`)) return;
    try { await api.delete(`/projects/${project._id}`); setSelected(null); await refresh(); }
    catch(err) { setError(err.response?.data?.message || "Could not delete project."); }
  }

  const filteredTasks = useMemo(() => tasks.filter(t => `${t.title} ${t.description}`.toLowerCase().includes(query.toLowerCase())), [tasks,query]);
  const columns = [
    {key:"todo",label:"To do",tone:"slate"},
    {key:"in-progress",label:"In progress",tone:"violet"},
    {key:"completed",label:"Completed",tone:"green"}
  ];

  if (loading) return <div className="loading-screen">Loading your workspace…</div>;

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="side-brand"><span className="brand-mark small"><ClipboardList size={18}/></span> taskflow</div>
        <div className="workspace-label">WORKSPACE</div>
        <button className={`nav-item ${view==="overview"?"active":""}`} onClick={()=>{setView("overview");setSelected(null);}}><LayoutDashboard size={17}/> Overview</button>
        <button className={`nav-item ${view==="project"?"active":""}`} onClick={()=>setView("project")}><FolderKanban size={17}/> Projects</button>
        <div className="side-section-head"><span>YOUR PROJECTS</span><button className="icon-btn" onClick={()=>setShowProject(true)} aria-label="Add project"><Plus size={15}/></button></div>
        <div className="project-nav">
          {projects.map(p=><button key={p._id} className={`project-link ${selected?._id===p._id?"chosen":""}`} onClick={()=>{setSelected(p);setView("project");}}><span className="project-square">{p.name.slice(0,1).toUpperCase()}</span><span>{p.name}</span></button>)}
          {projects.length===0 && <p className="side-empty">Your projects will appear here.</p>}
        </div>
        <div className="sidebar-bottom">
          <div className="user-chip"><div className="avatar">{user.name.slice(0,1).toUpperCase()}</div><div className="user-meta"><strong>{user.name}</strong><small>{user.email}</small></div><button className="icon-btn" onClick={onLogout} title="Sign out"><LogOut size={16}/></button></div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar"><div><span className="crumb">Workspace</span><span className="crumb-sep">/</span><strong>{view==="overview"?"Overview":selected?.name || "Projects"}</strong></div><div className="topbar-right"><div className="searchbox"><Search size={15}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search tasks"/></div><span className="avatar top-avatar">{user.name.slice(0,1).toUpperCase()}</span></div></header>
        <div className="content">
          {error && <div className="alert page-alert">{error}<button onClick={()=>setError("")}><X size={15}/></button></div>}
          {view==="overview" && <>
            <div className="page-heading"><div><p className="eyebrow">YOUR WORKSPACE</p><h1>Good to see you, {user.name.split(" ")[0]}.</h1><p className="muted">Here’s what’s happening across your projects.</p></div><button className="btn primary" onClick={()=>setShowProject(true)}><Plus size={17}/> New project</button></div>
            <div className="stats-grid">
              <Stat icon={<FolderKanban/>} label="Projects" value={summary.projects} tone="blue"/>
              <Stat icon={<ClipboardList/>} label="Total tasks" value={summary.totalTasks} tone="violet"/>
              <Stat icon={<Activity/>} label="In progress" value={summary.inProgress} tone="amber"/>
              <Stat icon={<CheckCircle2/>} label="Completed" value={summary.completed} tone="green"/>
            </div>
            <section className="section"><div className="section-title"><div><h2>Projects</h2><p className="muted">Pick up where your team left off.</p></div><button className="text-btn" onClick={()=>setView("project")}>View all <ArrowRight size={15}/></button></div>
              <div className="project-grid">{projects.map(p=><button className="project-card" key={p._id} onClick={()=>{setSelected(p);setView("project");}}><div className="project-card-icon"><FolderKanban size={19}/></div><h3>{p.name}</h3><p>{p.description || "No description yet."}</p><div className="project-card-foot"><span>{p.members?.length || 1} member(s)</span><ArrowRight size={16}/></div></button>)}
              {projects.length===0 && <Empty title="No projects yet" text="Create your first project to start organizing work."/>}</div>
            </section>
          </>}
          {view==="project" && <>
            <div className="page-heading"><div><p className="eyebrow">PROJECT BOARD</p><h1>{selected?.name || "Your projects"}</h1><p className="muted">{selected?.description || "Select a project or create a new one."}</p></div><div className="heading-actions"><button className="btn secondary" onClick={()=>setShowProject(true)}><Plus size={16}/> New project</button>{selected && <button className="btn primary" onClick={()=>setShowTask(true)}><Plus size={16}/> New task</button>}</div></div>
            {!selected ? <div className="project-grid">{projects.map(p=><button className="project-card" key={p._id} onClick={()=>setSelected(p)}><div className="project-card-icon"><FolderKanban size={19}/></div><h3>{p.name}</h3><p>{p.description || "No description yet."}</p></button>)}</div> :
              <><div className="board-toolbar"><span className="muted">{tasks.length} tasks in this project</span><button className="text-btn danger-text" onClick={()=>deleteProject(selected)}><Trash2 size={15}/> Delete project</button></div>
              <div className="board">{columns.map(col=><section className="board-column" key={col.key}><div className="column-head"><span className={`column-dot ${col.tone}`}/><strong>{col.label}</strong><span className="count">{filteredTasks.filter(t=>t.status===col.key).length}</span></div>
                <div className="task-list">{filteredTasks.filter(t=>t.status===col.key).map(task=><article className="task-card" key={task._id}><div className="task-card-top"><span className={`priority ${task.priority}`}>{task.priority}</span><button className="icon-btn subtle-btn" onClick={()=>deleteTask(task)} aria-label="Delete task"><Trash2 size={14}/></button></div><h3>{task.title}</h3><p>{task.description || "No description"}</p><div className="task-card-foot"><span className="task-date">{task.dueDate ? new Date(task.dueDate).toLocaleDateString() : "No due date"}</span><select aria-label="Task status" value={task.status} onChange={e=>changeStatus(task,e.target.value)}><option value="todo">To do</option><option value="in-progress">In progress</option><option value="completed">Completed</option></select></div></article>)}
                {filteredTasks.filter(t=>t.status===col.key).length===0 && <div className="column-empty">No tasks here yet</div>}</div></section>)}</div></>}
          </>}
        </div>
      </main>

      {showProject && <Modal title="Create a project" onClose={()=>setShowProject(false)}><form className="form-stack" onSubmit={createProject}><label>Project name<input autoFocus required value={projectForm.name} onChange={e=>setProjectForm({...projectForm,name:e.target.value})} placeholder="Website redesign"/></label><label>Description<textarea value={projectForm.description} onChange={e=>setProjectForm({...projectForm,description:e.target.value})} placeholder="What is this project about?"/></label><button className="btn primary full">Create project</button></form></Modal>}
      {showTask && <Modal title="Create a task" onClose={()=>setShowTask(false)}><form className="form-stack" onSubmit={createTask}><label>Task title<input autoFocus required value={taskForm.title} onChange={e=>setTaskForm({...taskForm,title:e.target.value})} placeholder="Design the dashboard"/></label><label>Description<textarea value={taskForm.description} onChange={e=>setTaskForm({...taskForm,description:e.target.value})} placeholder="Add task details"/></label><label>Priority<select value={taskForm.priority} onChange={e=>setTaskForm({...taskForm,priority:e.target.value})}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label><button className="btn primary full">Create task</button></form></Modal>}
    </div>
  );
}

function Stat({icon,label,value,tone}) { return <div className="stat-card"><div className={`stat-icon ${tone}`}>{icon}</div><div><span>{label}</span><strong>{value}</strong></div></div>; }
function Empty({title,text}) { return <div className="empty-state"><div className="empty-icon"><FolderKanban/></div><h3>{title}</h3><p>{text}</p></div>; }
function Modal({title,children,onClose}) { return <div className="modal-backdrop" onMouseDown={onClose}><div className="modal" onMouseDown={e=>e.stopPropagation()}><div className="modal-head"><h2>{title}</h2><button className="icon-btn" onClick={onClose}><X size={18}/></button></div>{children}</div></div>; }

export default function App() {
  const [user,setUser] = useState(null);
  const [checking,setChecking] = useState(true);
  useEffect(() => {
    const token = localStorage.getItem("taskflow_token");
    if (!token) {setChecking(false);return;}
    api.get("/auth/me").then(({data})=>setUser(data.user)).catch(()=>localStorage.removeItem("taskflow_token")).finally(()=>setChecking(false));
  },[]);
  function logout() { localStorage.removeItem("taskflow_token");setUser(null); }
  if (checking) return <div className="loading-screen">Preparing TaskFlow…</div>;
  return user ? <AppShell user={user} onLogout={logout}/> : <AuthScreen onAuth={setUser}/>;
}
