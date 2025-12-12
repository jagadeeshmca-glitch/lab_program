// public/app.js (Authentication and Protected Fetch Logic)
const API_BASE = '/api';

// --- AUTHENTICATION HELPERS ---

function getAuthHeaders() {
    const token = localStorage.getItem('userToken');
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
    };
}

function showMessage(type, text, targetId) {
    const target = document.getElementById(targetId || 'message');
    if (!target) return;
    target.className = `alert mt-3 alert-${type}`;
    target.textContent = text;
    target.style.display = 'block';
    setTimeout(() => target.style.display = 'none', 5000);
}

function logout() {
    localStorage.removeItem('userToken');
    localStorage.removeItem('userRole');
    localStorage.removeItem('userName');
    window.location.href = '/'; // Redirect to login
}

// --- FRONTEND ROUTING AND LISTENERS ---

document.addEventListener('DOMContentLoaded', () => {
    const currentPath = window.location.pathname;
    
    // 1. LOGIN/REGISTER PAGE
    if (currentPath === '/' || currentPath.includes('index.html')) {
        document.getElementById('studentLoginForm')?.addEventListener('submit', handleLogin);
        document.getElementById('teacherLoginForm')?.addEventListener('submit', handleLogin);
        document.getElementById('registerForm')?.addEventListener('submit', handleRegister);
    }
    
    // 2. ADMIN PANEL
    if (currentPath.includes('admin.html')) {
        if (localStorage.getItem('userRole') !== 'teacher') {
            alert('Access Denied. Please log in as a Teacher.');
            return window.location.href = '/';
        }
        loadStudentAllocations();
        loadUngradedSubmissions();
        setupAdminListeners();
    }

    // 3. STUDENT RESULTS PAGE
    if (currentPath.includes('student_results.html')) {
        if (localStorage.getItem('userRole') !== 'student') {
            alert('Access Denied. Please log in as a Student.');
            return window.location.href = '/';
        }
        loadStudentDashboard();
    }
});

// --- AUTHENTICATION HANDLERS ---

function showRegister(role) {
    document.getElementById('registerRole').value = role;
    document.getElementById('registerModalLabel').textContent = `${role.charAt(0).toUpperCase() + role.slice(1)} Registration`;
    document.getElementById('classGroup').style.display = (role === 'student' ? 'block' : 'none');
    
    const registerModal = new bootstrap.Modal(document.getElementById('registerModal'));
    registerModal.show();
}

async function handleRegister(e) {
    e.preventDefault();
    const form = e.target;
    const formData = Object.fromEntries(new FormData(form).entries());
    const modal = bootstrap.Modal.getInstance(document.getElementById('registerModal'));

    try {
        const response = await fetch(`${API_BASE}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(formData)
        });
        const data = await response.json();

        if (!response.ok) throw new Error(data.message || 'Registration failed.');

        modal.hide();
        showMessage('success', `${data.message} Please log in now.`, 'authMessage');

    } catch (error) {
        showMessage('danger', error.message, 'authMessage');
    }
}

async function handleLogin(e) {
    e.preventDefault();
    const form = e.target;
    const formData = Object.fromEntries(new FormData(form).entries());

    try {
        const response = await fetch(`${API_BASE}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(formData)
        });
        const data = await response.json();

        if (!response.ok) throw new Error(data.message || 'Login failed.');
        
        // Save JWT token and user details
        localStorage.setItem('userToken', data.token);
        localStorage.setItem('userRole', data.role);
        localStorage.setItem('userName', data.name);
        
        // Redirect based on role
        if (data.role === 'teacher') {
            window.location.href = '/admin.html';
        } else {
            window.location.href = '/student_results.html';
        }

    } catch (error) {
        showMessage('danger', error.message, 'authMessage');
    }
}

// --- STUDENT RESULTS HANDLER ---

async function loadStudentDashboard() {
    const studentNameDisplay = document.getElementById('studentNameDisplay');
    const resultsContainer = document.getElementById('resultsContainer');
    
    resultsContainer.innerHTML = '<p class="text-center text-info">Loading results...</p>';
    studentNameDisplay.textContent = localStorage.getItem('userName') || 'Student';

    try {
        const response = await fetch(`${API_BASE}/students/dashboard`, {
            headers: getAuthHeaders()
        });
        let data;
        try {
            data = await response.json();
        } catch (parseErr) {
            const text = await response.text();
            resultsContainer.innerHTML = `<p class="alert alert-warning">${text || 'Error fetching results.'}</p>`;
            return;
        }

        if (!response.ok) {
            resultsContainer.innerHTML = `<p class="alert alert-warning">${data.message || 'Error fetching results.'}</p>`;
            return;
        }

        const safeProgram = (p) => p || { name: "Not Assigned", mark: "Pending", comment: "", description: "", submissionId: null, code: "" };

        const renderProgram = (program, isFirst) => `
            <div class="col-md-6 mb-4">
                <div class="card h-100 shadow border-${isFirst ? 'primary' : 'success'}">
                    <div class="card-header bg-${isFirst ? 'primary' : 'success'} text-white">
                        <h5 class="mb-0">${program.name}</h5>
                    </div>
                    <div class="card-body">
                        <p class="h4">Mark: 
                            <span class="badge bg-${program.mark === 'Pending' ? 'secondary' : program.mark >= 50 ? 'success' : 'danger'}">
                                ${program.mark}
                            </span>
                        </p>
                        <div class="mb-2 text-muted">Question</div>
                        <div class="p-2 border rounded mb-3" style="white-space: pre-wrap;">${program.description || 'No question provided.'}</div>
                        <div class="mb-2">Your Answer</div>
                        <textarea class="form-control mb-2" rows="6" id="answer_${program.submissionId || ''}" placeholder="Write your answer here...">${program.code || ''}</textarea>
                        <div class="d-flex justify-content-end">
                            <button class="btn btn-sm btn-outline-primary" ${program.submissionId ? '' : 'disabled'} onclick="saveSubmission('${program.submissionId}')">Save Answer</button>
                        </div>
                        <hr>
                        <h6>Teacher Feedback</h6>
                        <blockquote class="blockquote small bg-light p-2 rounded">${program.comment || 'No feedback yet.'}</blockquote>
                    </div>
                </div>
            </div>
        `;
        
        resultsContainer.innerHTML = `<div class="row">
            ${renderProgram(safeProgram(data.program1), true)}
            ${renderProgram(safeProgram(data.program2), false)}
        </div>`;

    } catch (error) {
        try {
            const fallback = await fetch(`${API_BASE}/students/my-results`, { headers: getAuthHeaders() });
            const fbData = await fallback.json();
            if (fallback.ok) {
                const safeProgram = (p) => p || { name: "Not Assigned", mark: "Pending", comment: "" };
                const renderProgramLite = (program, isFirst) => `
                    <div class="col-md-6 mb-4">
                        <div class="card h-100 shadow border-${isFirst ? 'primary' : 'success'}">
                            <div class="card-header bg-${isFirst ? 'primary' : 'success'} text-white">
                                <h5 class="mb-0">${program.name}</h5>
                            </div>
                            <div class="card-body">
                                <p class="h4">Mark:
                                    <span class="badge bg-${program.mark === 'Pending' ? 'secondary' : program.mark >= 50 ? 'success' : 'danger'}">${program.mark}</span>
                                </p>
                                <h6>Teacher Feedback</h6>
                                <blockquote class="blockquote small bg-light p-2 rounded">${program.comment || 'No feedback yet.'}</blockquote>
                            </div>
                        </div>
                    </div>`;
                resultsContainer.innerHTML = `<div class="alert alert-info">Dashboard temporarily unavailable. Showing results view.</div>
                <div class="row">${renderProgramLite(safeProgram(fbData.program1), true)}${renderProgramLite(safeProgram(fbData.program2), false)}</div>`;
                return;
            }
        } catch (_) {}
        resultsContainer.innerHTML = `<p class="alert alert-danger">Failed to load results. Server or network error.</p>`;
    }
}

async function saveSubmission(submissionId) {
    try {
        const text = document.getElementById(`answer_${submissionId}`)?.value || '';
        const res = await fetch(`${API_BASE}/students/submission/${submissionId}`, {
            method: 'PUT',
            headers: getAuthHeaders(),
            body: JSON.stringify({ codeSubmission: text })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Failed to save.');
        showMessage('success', 'Answer saved.', 'message');
    } catch (err) {
        showMessage('danger', err.message, 'message');
    }
}

// --- ADMIN HANDLERS (UPDATED WITH ERROR FIXES) ---

function setupAdminListeners() {
    document.getElementById('sidebarToggle')?.addEventListener('click', () => {
        document.getElementById('wrapper').classList.toggle('toggled');
    });
    document.getElementById('addStudentForm')?.addEventListener('submit', handleAddStudent);
    document.getElementById('gradeForm')?.addEventListener('submit', handleGradeSubmission);
    document.getElementById('addProgramForm')?.addEventListener('submit', handleAddProgram);
    document.getElementById('importProgramsForm')?.addEventListener('submit', handleImportPrograms);
}

// --- FIXED STUDENT ALLOCATION WITH NULL-SAFE PROGRAMS ---
async function loadStudentAllocations() {
    const tableBody = document.getElementById('studentAllocationTable');
    if (!tableBody) return;
    tableBody.innerHTML = '<tr><td colspan="5" class="text-center text-info">Loading...</td></tr>';
    
    try {
        const response = await fetch(`${API_BASE}/teacher/allocations`, {
            headers: getAuthHeaders()
        }); 
        const allocations = await response.json();

        if (!response.ok) throw new Error(allocations.message || 'Failed to fetch allocations.');

        if (!allocations.length) {
            tableBody.innerHTML = '<tr><td colspan="5" class="text-center text-muted">No students allocated yet.</td></tr>';
            return;
        }

        tableBody.innerHTML = allocations.map(alloc => {
            const p1 = alloc.program1 || { programId: '-', name: 'Not Assigned' };
            const p2 = alloc.program2 || { programId: '-', name: 'Not Assigned' };

            return `
                <tr>
                    <td>${alloc.student?.name ?? "N/A"}</td>
                    <td>${alloc.student?.registerNumber ?? "N/A"}</td>
                    <td>${alloc.student?.class ?? "N/A"}</td>
                    <td>
                        #${p1.programId} ${p1.name}<br>
                        #${p2.programId} ${p2.name}
                    </td>
                    <td>
                        <button class="btn btn-sm btn-danger" onclick="reallocate('${alloc.student._id}')">Re-allocate</button>
                    </td>
                </tr>
            `;
        }).join('');

    } catch (error) {
        tableBody.innerHTML = `<tr><td colspan="5" class="text-center text-danger">${error.message}</td></tr>`;
    }
}

// --- ADD STUDENT FIXED ---
async function handleAddStudent(e) {
    e.preventDefault();
    const name = document.getElementById('modalStudentName').value;
    const registerNumber = document.getElementById('modalRegisterNumber').value;
    const studentClass = document.getElementById('modalStudentClass').value;
    const password = 'temp-password';
    const modal = bootstrap.Modal.getInstance(document.getElementById('addStudentModal'));

    try {
        const response = await fetch(`${API_BASE}/students`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({ name, registerNumber, studentClass, password })
        });
        const data = await response.json();

        if (!response.ok) throw new Error(data.message || 'Failed to add student.');

        showMessage('success', `Student ${data.student.name} added.`, 'studentMessage');
        modal.hide();
        document.getElementById('addStudentForm').reset();
        loadStudentAllocations();

    } catch (error) {
        showMessage('danger', error.message, 'studentMessage');
    }
}

// --- REALLOCATE FIXED ---
async function reallocate(studentId) {
    if (!confirm('Are you sure you want to re-allocate programs for this student?')) return;

    try {
        const response = await fetch(`${API_BASE}/allocate/reallocate/${studentId}`, {
            method: 'PUT',
            headers: getAuthHeaders()
        });
        const data = await response.json();

        if (!response.ok) throw new Error(data.message || 'Failed to re-allocate.');

        const label = data.programs.map(p => `#${p.programId} ${p.name}`).join(' & ');
        showMessage('info', `Re-allocation successful. New programs: ${label}.`, 'studentMessage');
        loadStudentAllocations();

    } catch (error) {
        showMessage('danger', error.message, 'studentMessage');
    }
}

// --- UNGRADED SUBMISSIONS FIXED WITH NULL-SAFE PROGRAM ---
async function loadUngradedSubmissions() {
    const tableBody = document.getElementById('ungradedSubmissionsTable');
    if (!tableBody) return;

    tableBody.innerHTML = '<tr><td colspan="4" class="text-center text-info">Loading...</td></tr>';

    try {
        const response = await fetch(`${API_BASE}/teacher/submissions/ungraded`, {
            headers: getAuthHeaders()
        });
        const submissions = await response.json();

        if (!response.ok) throw new Error(submissions.message || 'Failed to load ungraded submissions.');

        if (!submissions.length) {
            tableBody.innerHTML = '<tr><td colspan="4" class="text-center text-success">All programs are graded! 🎉</td></tr>';
            return;
        }

        tableBody.innerHTML = submissions.map(s => {
            const program = s.program || { name: "Not Assigned" };

            return `
                <tr>
                    <td>${s.student?.name ?? "N/A"}</td>
                    <td>${s.student?.registerNumber ?? "N/A"}</td>
                    <td>${program.name}</td>
                    <td class="small"><pre class="mb-0" style="white-space:pre-wrap;max-height:8rem;overflow:auto;">${(s.codeSubmission || '').substring(0,500)}</pre></td>
                    <td>
                        <button class="btn btn-sm btn-secondary me-1" data-view-submission-id="${s._id}">View</button>
                        <button class="btn btn-sm btn-primary" data-submission-id="${s._id}">Grade</button>
                    </td>
                </tr>
            `;
        }).join('');

        tableBody.querySelectorAll('button[data-submission-id]').forEach(btn => {
            const subId = btn.getAttribute('data-submission-id');
            const subObj = submissions.find(s => s._id === subId) || {};
            btn._code = subObj.codeSubmission || '';
            btn.addEventListener('click', () => {
                document.getElementById('submissionId').value = subId;
                const codeEl = document.getElementById('submittedCode');
                if (codeEl) codeEl.textContent = btn._code || '';
                const modal = new bootstrap.Modal(document.getElementById('gradeModal'));
                modal.show();
            });
        });

        tableBody.querySelectorAll('button[data-view-submission-id]').forEach(btn => {
            const subId = btn.getAttribute('data-view-submission-id');
            const subObj = submissions.find(s => s._id === subId) || {};
            btn.addEventListener('click', () => {
                document.getElementById('submissionId').value = subId;
                const codeEl = document.getElementById('submittedCode');
                if (codeEl) codeEl.textContent = subObj.codeSubmission || '';
                const modal = new bootstrap.Modal(document.getElementById('gradeModal'));
                modal.show();
            });
        });

    } catch (error) {
        tableBody.innerHTML = `<tr><td colspan="4" class="text-center text-danger">${error.message}</td></tr>`;
    }
}

// --- GRADE SUBMISSION FIXED ---
async function handleGradeSubmission(e) {
    e.preventDefault();
    const submissionId = document.getElementById('submissionId').value;
    const markAwarded = document.getElementById('markInput').value;
    const teacherComment = document.getElementById('commentInput').value;
    const modal = bootstrap.Modal.getInstance(document.getElementById('gradeModal'));

    try {
        const response = await fetch(`${API_BASE}/teacher/grade/${submissionId}`, {
            method: 'PUT',
            headers: getAuthHeaders(),
            body: JSON.stringify({ markAwarded: parseInt(markAwarded), teacherComment })
        });
        const data = await response.json();

        if (!response.ok) throw new Error(data.message || 'Failed to save grade.');

        showMessage('success', data.message, 'studentMessage');
        modal.hide();
        loadUngradedSubmissions();

    } catch (error) {
        showMessage('danger', error.message, 'studentMessage');
    }
}

// --- EXPORT RESULTS ---
function exportResults(type) {
    const endpointMap = {
        excel: { url: `${API_BASE}/teacher/export/excel`, filename: 'Results.xlsx' },
        text: { url: `${API_BASE}/teacher/export/text`, filename: 'Results.txt' },
        docs: { url: `${API_BASE}/teacher/export/docs`, filename: 'Results.doc' },
        json: { url: `${API_BASE}/teacher/export/json`, filename: 'Results.json' },
        dbjson: { url: `${API_BASE}/teacher/export/dbjson`, filename: 'Database.json' }
    };
    const cfg = endpointMap[type];
    if (!cfg) return;
    fetch(cfg.url, { headers: getAuthHeaders() })
        .then(res => {
            if (!res.ok) throw new Error('Failed to export results.');
            return res.blob();
        })
        .then(blob => {
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = cfg.filename;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);
        })
        .catch(err => showMessage('danger', err.message, 'studentMessage'));
}

// --- ADD PROGRAM ---
async function handleAddProgram(e) {
    e.preventDefault();
    const programId = parseInt(document.getElementById('modalProgramId').value, 10);
    const name = document.getElementById('modalProgramName').value;
    const description = document.getElementById('modalProgramDescription').value;
    const modal = bootstrap.Modal.getInstance(document.getElementById('addProgramModal'));

    try {
        const res = await fetch(`${API_BASE}/teacher/programs`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({ programId, name, description })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Failed to add program.');
        showMessage('success', `Program ${data.name} added.`, 'studentMessage');
        modal.hide();
        document.getElementById('addProgramForm').reset();
        loadStudentAllocations();
    } catch (err) {
        showMessage('danger', err.message, 'studentMessage');
    }
}

// --- IMPORT PROGRAMS ---
async function handleImportPrograms(e) {
    e.preventDefault();
    const modal = bootstrap.Modal.getInstance(document.getElementById('importProgramsModal'));
    const fileInput = document.getElementById('importFile');
    const type = document.getElementById('importType').value;
    const file = fileInput.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async () => {
        try {
            let programs = [];
            const text = reader.result;

            if (type === 'csv') {
                const lines = String(text).split(/\r?\n/).filter(l => l.trim().length);
                programs = lines.map(l => {
                    const parts = l.split(',');
                    return {
                        programId: parseInt(parts[0], 10),
                        name: parts[1],
                        description: parts.slice(2).join(',') || ''
                    };
                }).filter(p => Number.isInteger(p.programId) && p.name);

            } else if (type === 'json') {
                const parsed = JSON.parse(text);
                programs = Array.isArray(parsed) ? parsed : parsed.programs || [];

            } else if (type === 'doc') {
                const parser = new DOMParser();
                const doc = parser.parseFromString(text, 'text/html');
                const rows = [...doc.querySelectorAll('table tr')];
                programs = rows.slice(1).map(r => {
                    const cells = r.querySelectorAll('td');
                    return {
                        programId: parseInt(cells[0]?.textContent.trim(), 10),
                        name: cells[1]?.textContent.trim(),
                        description: cells[2]?.textContent.trim() || ''
                    };
                });
            }

            // BULK IMPORT
            const res = await fetch(`${API_BASE}/teacher/programs/bulk`, {
                method: 'POST',
                headers: getAuthHeaders(),
                body: JSON.stringify({ programs })
            });
            const data = await res.json();

            if (!res.ok) throw new Error(data.message || 'Import failed.');
            showMessage('success', `Imported ${data.inserted} programs. Skipped ${data.skipped}.`, 'studentMessage');
            modal.hide();
            fileInput.value = '';
            loadStudentAllocations();

        } catch (err) {
            showMessage('danger', err.message, 'studentMessage');
        }
    };

    reader.readAsText(file);
}
