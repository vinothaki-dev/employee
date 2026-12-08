const API_URL = "http://localhost:8080/api/employees";

// ---------- DOM references ----------
const form = document.getElementById("employeeForm");
const formSection = document.getElementById("formSection");
const formTitle = document.getElementById("formTitle");
const submitBtn = document.getElementById("submitBtn");
const clearBtn = document.getElementById("clearBtn");
const toast = document.getElementById("toast");
const totalCount = document.getElementById("totalCount");
const tableBody = document.getElementById("employeeTableBody");
const tableWrapper = document.getElementById("tableWrapper");
const emptyState = document.getElementById("emptyState");
const resultInfo = document.getElementById("resultInfo");
const searchInput = document.getElementById("searchInput");
const searchBtn = document.getElementById("searchBtn");
const clearSearchBtn = document.getElementById("clearSearchBtn");

const fields = [
    "employeeId",
    "employeeName",
    "email",
    "phoneNumber",
    "department",
    "designation",
    "salary"
];

const labels = {
    employeeId: "Employee ID",
    employeeName: "Employee name",
    email: "Email",
    phoneNumber: "Phone number",
    department: "Department",
    designation: "Designation",
    salary: "Salary"
};

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phoneRegex = /^[6-9][0-9]{9}$/;

// ---------- State ----------
let displayedEmployees = [];   // rows currently shown in the table
let editingEmployeeId = null;  // null = add mode, otherwise the Employee ID being edited
let toastTimer = null;

// ---------- Helpers ----------
function showMessage(text, type) {
    toast.textContent = text;
    toast.className = "toast show " + type;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        toast.className = "toast";
    }, 4500);
}

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function formatSalary(value) {
    return Number(value).toLocaleString("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: 2
    });
}

function setFieldError(field, text) {
    document.getElementById(field + "Error").textContent = text;
    document.getElementById(field).classList.toggle("invalid", text !== "");
}

function clearErrors() {
    fields.forEach(field => setFieldError(field, ""));
}

async function readErrorBody(response) {
    try {
        return await response.json();
    } catch (e) {
        return null;
    }
}

function applyServerFieldErrors(errorData) {
    if (errorData && errorData.fieldErrors) {
        Object.entries(errorData.fieldErrors).forEach(([field, msg]) => {
            if (fields.includes(field)) {
                setFieldError(field, msg);
            }
        });
    }
}

function submitLabel() {
    return editingEmployeeId === null ? "Add Employee" : "Update Employee";
}

// ---------- Validation (same rules as Phase 1) ----------
function validateForm() {
    clearErrors();
    let valid = true;

    fields.forEach(field => {
        const value = document.getElementById(field).value.trim();
        if (value === "") {
            setFieldError(field, labels[field] + " is required");
            valid = false;
        }
    });

    const email = document.getElementById("email").value.trim();
    if (email !== "" && !emailRegex.test(email)) {
        setFieldError("email", "Enter a valid email address");
        valid = false;
    }

    const phone = document.getElementById("phoneNumber").value.trim();
    if (phone !== "" && !phoneRegex.test(phone)) {
        setFieldError("phoneNumber", "Enter a valid 10-digit phone number");
        valid = false;
    }

    const salaryValue = document.getElementById("salary").value.trim();
    if (salaryValue !== "" && Number(salaryValue) <= 0) {
        setFieldError("salary", "Salary must be greater than 0");
        valid = false;
    }

    return valid;
}

function collectEmployeeData() {
    return {
        employeeId: document.getElementById("employeeId").value.trim(),
        employeeName: document.getElementById("employeeName").value.trim(),
        email: document.getElementById("email").value.trim(),
        phoneNumber: document.getElementById("phoneNumber").value.trim(),
        department: document.getElementById("department").value.trim(),
        designation: document.getElementById("designation").value.trim(),
        salary: parseFloat(document.getElementById("salary").value)
    };
}

// ---------- Form modes ----------
function exitEditMode() {
    editingEmployeeId = null;
    form.reset();
    clearErrors();
    document.getElementById("employeeId").readOnly = false;
    formTitle.textContent = "Add Employee";
    submitBtn.textContent = submitLabel();
    clearBtn.textContent = "Clear";
    formSection.classList.remove("editing");
}

function enterEditMode(employee) {
    clearErrors();
    editingEmployeeId = employee.employeeId;

    document.getElementById("employeeId").value = employee.employeeId;
    document.getElementById("employeeName").value = employee.employeeName;
    document.getElementById("email").value = employee.email;
    document.getElementById("phoneNumber").value = employee.phoneNumber;
    document.getElementById("department").value = employee.department;
    document.getElementById("designation").value = employee.designation;
    document.getElementById("salary").value = employee.salary;

    document.getElementById("employeeId").readOnly = true; // Employee ID cannot be changed
    formTitle.textContent = "Edit Employee (" + employee.employeeId + ")";
    submitBtn.textContent = submitLabel();
    clearBtn.textContent = "Cancel Edit";
    formSection.classList.add("editing");

    formSection.scrollIntoView({ behavior: "smooth", block: "start" });
    document.getElementById("employeeName").focus();
}

// ---------- Table rendering ----------
function renderTable(list, emptyText) {
    displayedEmployees = list;
    tableBody.innerHTML = "";

    if (list.length === 0) {
        tableWrapper.hidden = true;
        emptyState.hidden = false;
        emptyState.textContent = emptyText;
        return;
    }

    emptyState.hidden = true;
    tableWrapper.hidden = false;

    tableBody.innerHTML = list.map(emp => `
        <tr>
            <td>${escapeHtml(emp.employeeId)}</td>
            <td>${escapeHtml(emp.employeeName)}</td>
            <td>${escapeHtml(emp.email)}</td>
            <td>${escapeHtml(emp.phoneNumber)}</td>
            <td>${escapeHtml(emp.department)}</td>
            <td>${escapeHtml(emp.designation)}</td>
            <td>${escapeHtml(formatSalary(emp.salary))}</td>
            <td class="actions-cell">
                <button type="button" class="btn btn-edit" data-action="edit"
                        data-id="${escapeHtml(emp.employeeId)}">Edit</button>
                <button type="button" class="btn btn-delete" data-action="delete"
                        data-id="${escapeHtml(emp.employeeId)}">Delete</button>
            </td>
        </tr>
    `).join("");
}

// ---------- GET all ----------
async function loadEmployees() {
    try {
        const response = await fetch(API_URL);
        if (!response.ok) {
            throw new Error("Status " + response.status);
        }
        const employees = await response.json();
        totalCount.textContent = employees.length;
        resultInfo.textContent = employees.length > 0
            ? "Showing all " + employees.length + " employee(s)"
            : "";
        renderTable(employees, "No employees available. Add an employee using the form above.");
    } catch (error) {
        totalCount.textContent = "-";
        resultInfo.textContent = "";
        renderTable([], "Unable to load employees. Make sure the backend is running on port 8080.");
        showMessage("Unable to load employees from the server.", "failure");
    }
}

// ---------- GET by Employee ID ----------
async function searchEmployee() {
    const id = searchInput.value.trim();
    if (id === "") {
        showMessage("Enter an Employee ID to search.", "failure");
        return;
    }

    try {
        const response = await fetch(API_URL + "/" + encodeURIComponent(id));

        if (response.ok) {
            const employee = await response.json();
            resultInfo.textContent = "Search result for Employee ID: " + id;
            renderTable([employee], "");
        } else if (response.status === 404) {
            resultInfo.textContent = "Search result for Employee ID: " + id;
            renderTable([], "No employee found with ID '" + id + "'.");
        } else {
            const errorData = await readErrorBody(response);
            showMessage(errorData && errorData.message ? errorData.message : "Search failed.", "failure");
        }
    } catch (error) {
        showMessage("Unable to connect to the server. Make sure the backend is running on port 8080.", "failure");
    }
}

function clearSearch() {
    searchInput.value = "";
    loadEmployees();
}

// ---------- Submit: POST (add) or PUT (update) ----------
form.addEventListener("submit", async function (event) {
    event.preventDefault();

    if (!validateForm()) {
        showMessage("Please correct the highlighted fields.", "failure");
        return;
    }

    const isEdit = editingEmployeeId !== null;
    const url = isEdit ? API_URL + "/" + encodeURIComponent(editingEmployeeId) : API_URL;
    const method = isEdit ? "PUT" : "POST";
    const employee = collectEmployeeData();

    submitBtn.disabled = true;
    submitBtn.textContent = "Saving...";

    try {
        const response = await fetch(url, {
            method: method,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(employee)
        });

        if (response.ok) {
            await response.json();
            showMessage(isEdit ? "Employee updated successfully!" : "Employee added successfully!", "success");
            exitEditMode();
            searchInput.value = "";
            await loadEmployees();
        } else {
            const errorData = await readErrorBody(response);
            applyServerFieldErrors(errorData);

            const msg = errorData && errorData.message
                ? errorData.message
                : "Failed to " + (isEdit ? "update" : "add") + " employee. Server returned status " + response.status;
            showMessage(msg, "failure");
        }
    } catch (error) {
        showMessage("Unable to connect to the server. Make sure the backend is running on port 8080.", "failure");
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = submitLabel();
    }
});

// ---------- DELETE ----------
async function deleteEmployee(employeeId) {
    const confirmed = window.confirm(
        "Are you sure you want to delete employee " + employeeId + "? This action cannot be undone."
    );
    if (!confirmed) {
        return;
    }

    try {
        const response = await fetch(API_URL + "/" + encodeURIComponent(employeeId), {
            method: "DELETE"
        });

        if (response.ok) {
            showMessage("Employee deleted successfully!", "success");
            if (editingEmployeeId === employeeId) {
                exitEditMode();
            }
            searchInput.value = "";
            await loadEmployees();
        } else {
            const errorData = await readErrorBody(response);
            showMessage(errorData && errorData.message ? errorData.message : "Failed to delete employee.", "failure");
            if (response.status === 404) {
                await loadEmployees();
            }
        }
    } catch (error) {
        showMessage("Unable to connect to the server. Make sure the backend is running on port 8080.", "failure");
    }
}

// ---------- Event wiring ----------
tableBody.addEventListener("click", function (event) {
    const button = event.target.closest("button[data-action]");
    if (!button) {
        return;
    }

    const employeeId = button.dataset.id;
    if (button.dataset.action === "edit") {
        const employee = displayedEmployees.find(e => e.employeeId === employeeId);
        if (employee) {
            enterEditMode(employee);
        }
    } else if (button.dataset.action === "delete") {
        deleteEmployee(employeeId);
    }
});

clearBtn.addEventListener("click", function () {
    exitEditMode();
});

searchBtn.addEventListener("click", searchEmployee);
clearSearchBtn.addEventListener("click", clearSearch);
searchInput.addEventListener("keydown", function (event) {
    if (event.key === "Enter") {
        event.preventDefault();
        searchEmployee();
    }
});

// Load employees automatically when the page opens
document.addEventListener("DOMContentLoaded", loadEmployees);
