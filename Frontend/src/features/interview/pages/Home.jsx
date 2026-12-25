import Progress from "./Progress"
import Practice from "./Practice"
import samples from "./samples.json"
import Compare from "./Compare"
import {useAuth} from "../../auth/hooks/useAuth.js"
import Jobs from "./Jobs"
import { useInterview } from '../hooks/useInterview.js'
import { useState, useRef } from "react"
import { useNavigate } from "react-router"

const Home = () => {
    const {handleLogout}=useAuth()
    const signOut=<button type="button" onClick={async()=>{
        sessionStorage.removeItem("gtjUsage")
        try{await handleLogout();window.location.replace("/login")}
        catch{window.alert("Could not sign out. Please retry.")}
    }}>Sign out</button>

    const { loading, generateReport,reports } = useInterview()
    const [ jobDescription, setJobDescription ] = useState("")
    const [ selfDescription, setSelfDescription ] = useState("")
    const resumeInputRef = useRef()
    const [resumeFile, setResumeFile] = useState(null)
    const [fileError, setFileError] = useState("")
    const selectResume = files => {
        if (!files.length) return
        const file = files[0]
        const error = files.length !== 1 || !/\.pdf$/i.test(file.name)
            ? "Choose one PDF file."
            : !file.size ? "This file is empty."
            : file.size > 3 * 1024 * 1024 ? "Choose a PDF up to 3 MB." : ""
        setFileError(error)
        setResumeFile(error ? null : file)
    }

    const navigate = useNavigate()
    const [progress, setProgress] = useState(null)

    const handleGenerateReport = async () => {
        if (fileError) return
        if (!jobDescription.trim()) return window.alert("Paste a job description first.")
        if (!resumeFile && !selfDescription.trim()) return window.alert("Select a PDF or enter a self-description.")
        setProgress({stage:"upload"})
        const data = await generateReport({ jobDescription, selfDescription, resumeFile, onProgress: setProgress })
        setProgress(null)
        if (data?._id) navigate(`/interview/${data._id}`)
    }

    if (new URLSearchParams(window.location.search).has("progress")) return <div className="home-page"><header className="mast"><a className="brand" href="/">GetTheJob</a><a href="/">Interview plans</a>{signOut}</header><Progress/></div>
    if (new URLSearchParams(window.location.search).has("practice")) return <div className="home-page"><header className="mast"><a className="brand" href="/">GetTheJob</a><a href="/">Interview plans</a>{signOut}</header><div style={{maxWidth:720,width:"92%",margin:"40px auto"}}><Practice active report={{...samples,_id:"quick"}}/></div></div>
    if (new URLSearchParams(window.location.search).has("compare")) return <div className="home-page"><header className="mast"><a className="brand" href="/">GetTheJob</a><a href="/">Interview plans</a>{signOut}</header><Compare /></div>
    if (new URLSearchParams(window.location.search).has("jobs")) return <div className="home-page"><header className="mast"><a className="brand" href="/">GetTheJob</a><a href="/">Interview plans</a>{signOut}</header><Jobs /></div>

    if (loading && progress) {
        const preview = progress.preview
        return <main className="home-page">
            <section aria-live="polite" style={{maxWidth:640,margin:"10vh auto",padding:24}}>
                <header className="page-header">
                    <h1>{preview ? <>Match score <span className="highlight">{preview.matchScore}%</span></>
                        : progress.stage === "read" ? "Comparing your profile with the job" : "Sending your profile"}</h1>
                </header>
                {!preview && (progress.found?.length || progress.missing?.length) ? <>
                    <h2>Quick keyword check</h2>
                    {progress.found.length > 0 && <p style={{margin:"1rem 0"}}>Found in your profile · {progress.found.join(", ")}</p>}
                    {progress.missing.length > 0 && <p style={{margin:"1rem 0"}}>No exact match · {progress.missing.join(", ")}</p>}
                    <p>This checks wording only. Gemini is reviewing your experience and the job requirements.</p>
                </> : null}
                {preview && <>
                    <h2>Skill gaps</h2>
                    {preview.skillGaps.map(({skill,severity},i) =>
                        <p key={i} style={{margin:"1rem 0"}}>{skill} · {severity} priority</p>)}
                    <p>Preparing your interview questions and seven-day plan…</p>
                </>}
                <progress aria-label="Generating report" style={{width:"100%",marginTop:24}} />
            </section>
        </main>
    }
    if (loading) {
        return (
            <main className='loading-screen'>
                <h1>Loading your interview plan...</h1>
            </main>
        )
    }

    return (
        <div className='home-page'>

            <div className="mast"><a href="/" className="brand">GetTheJob</a><a href="/?progress=1">My progress</a><a href="/?practice=1">Mock interview</a><a href="/?compare=1">Résumé check</a><a href="/?jobs=1">Off-campus jobs</a>{signOut}{reports.length > 0 && <a href="#plans">My plans ↓</a>}</div>
            <header className='page-header'>
                <h1>Build your <span className='highlight'>interview plan</span></h1>
                <p>Compare your résumé with a job listing and practice questions tailored to the role.</p>
            </header>

            {/* Main Card */}
            <div className='interview-card'>
                <div className='interview-card__body'>

                    {/* Left Panel - Job Description */}
                    <div className='panel panel--left'>
                        <div className='panel__header'>
                            <span className='panel__icon'>
                                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="7" width="20" height="14" rx="2" ry="2" /><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" /></svg>
                            </span>
                            <h2>Job description</h2>
                            <span className='badge badge--required'>Required</span>
                        </div>
                        <textarea
                            value={jobDescription}
                            onChange={(e) => setJobDescription(e.target.value)}
                            className='panel__textarea'
                            placeholder={`Paste the full job description here...`}
                            maxLength={5000}
                        />
                        <div className='char-counter'>
                            {jobDescription.length} / 5000 chars
                        </div>
                    </div>

                    {/* Vertical Divider */}
                    <div className='panel-divider' />

                    {/* Right Panel - Profile */}
                    <div className='panel panel--right'>
                        <div className='panel__header'>
                            <span className='panel__icon'>
                                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>
                            </span>
                            <h2>Your profile</h2>
                        </div>

                        {/* Upload résumé */}
                        <div className='upload-section'>
                            <label className='section-label'>
                                Upload Resume
                                <span className='badge badge--best'>PDF</span>
                            </label>
                            <label className='dropzone' htmlFor='resume' tabIndex={0} role="button"
                                onKeyDown={e => {
                                    if (e.key === "Enter" || e.key === " ") {
                                        e.preventDefault()
                                        resumeInputRef.current.click()
                                    }
                                }}
                                onDragOver={e => e.preventDefault()}
                                onDrop={e => { e.preventDefault(); selectResume(e.dataTransfer.files) }}>
                                <span className='dropzone__icon'>
                                    <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="16 16 12 12 8 16" /><line x1="12" y1="12" x2="12" y2="21" /><path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3" /></svg>
                                </span>
                                <p className='dropzone__title' role="status" style={{overflowWrap:"anywhere"}}>
                                    {resumeFile ? "Selected: " + resumeFile.name : "Click to upload or drag & drop"}
                                </p>
                                <p className='dropzone__subtitle'>{resumeFile
                                    ? Math.ceil(resumeFile.size / 1024) + " KB · Uploads when you generate your plan. Click to replace."
                                    : "PDF (Max 3 MB)"}</p>
                                <input ref={resumeInputRef} hidden type='file' id='resume' name='resume' accept='.pdf,application/pdf'
                                    onChange={e => { selectResume(e.target.files); e.target.value = "" }} />
                            </label>
                            {fileError && <p role="alert">{fileError}</p>}
                            {(resumeFile || fileError) && <button type="button"
                                onClick={() => { setResumeFile(null); setFileError("") }}>
                                {resumeFile ? "Remove PDF" : "Clear selection"}
                            </button>}
                        </div>

                        {/* OR Divider */}
                        <div className='or-divider'><span>OR</span></div>

                        {/* About you */}
                        <div className='self-description'>
                            <label className='section-label' htmlFor='selfDescription'>About you</label>
                            <textarea
                                onChange={(e) => { setSelfDescription(e.target.value) }}
                                id='selfDescription'
                                name='selfDescription'
                                className='panel__textarea panel__textarea--short'
                                placeholder="Briefly describe your experience, key skills, and years of experience if you don't have a resume handy..."
                            />
                        </div>

                        {/* Info Box */}
                        <div className='info-box'>
                            <span className='info-box__icon'>
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" stroke="#1a1f27" strokeWidth="2" /><line x1="12" y1="16" x2="12.01" y2="16" stroke="#1a1f27" strokeWidth="2" /></svg>
                            </span>
                            <p>Either a <strong>Resume</strong> or a <strong>Self Description</strong> is required to generate a personalized plan.</p>
                        </div>
                    </div>
                </div>

                {/* Card Footer */}
                <div className='interview-card__footer'>
                    <span className='footer-info'>Your keyword check appears first.</span>
                    <button
                        onClick={handleGenerateReport}
                        className='generate-btn'>
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 17l-6.2 4.3 2.4-7.4L2 9.4h7.6z" /></svg>
                        Generate interview plan
                    </button>
                </div>
            </div>

            {/* Recent Reports List */}
            {reports.length > 0 && (
                <section id='plans' className='recent-reports'>
                    <h2>Recent plans</h2>
                    <ul className='reports-list'>
                        {reports.map(report => (
                            <li tabIndex={0} role="link" onKeyDown={e => {if(e.key==="Enter") e.currentTarget.click()}} key={report._id} className='report-item' onClick={() => navigate(`/interview/${report._id}`)}>
                                <h3>{report.title || 'Untitled Position'}</h3>
                                <p className='report-meta'>Generated on {new Date(report.createdAt).toLocaleDateString()}</p>
                                <p className={`match-score ${report.matchScore >= 80 ? 'score--high' : report.matchScore >= 60 ? 'score--mid' : 'score--low'}`}>Match Score: {report.matchScore}%</p>
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            
        </div>
    )
}

export default Home
