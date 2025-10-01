// public/js/main.js

// === Variabel Global ===
let loginView,
  mainView,
  pageContent,
  pageTitle,
  navLinks,
  addStudentModal,
  addStudentForm,
  closeModalButton,
  editStudentModal,
  editStudentForm,
  editModalCloseButton,
  deleteConfirmModal,
  studentNameToDelete,
  confirmDeleteButton,
  cancelDeleteButton,
  checkoutConfirmModal,
  checkoutMessage,
  confirmCheckoutButton,
  cancelCheckoutButton;
const API_BASE_URL = window.location.origin;
let qrScanner;

// === Fungsi Utilitas ===
async function fetchProtectedData(url, options = {}) {
  const token = localStorage.getItem("authToken");
  if (!token) {
    showView("login");
    return;
  }
  const defaultOptions = {
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  };
  const finalOptions = { ...defaultOptions, ...options };
  finalOptions.headers = {
    ...defaultOptions.headers,
    ...(options.headers || {}),
  };
  const response = await fetch(url, finalOptions);
  if (response.status === 401) {
    localStorage.removeItem("authToken");
    showView("login");
    throw new Error("Sesi Anda telah berakhir. Silakan login kembali.");
  }
  return response;
}
function openModal(modal) {
  if (modal) modal.classList.remove("hidden");
}
function closeModal(modal) {
  if (modal) modal.classList.add("hidden");
}

// === Logika Halaman ===
const pageLogic = {
  dashboard: async () => {
    try {
      const response = await fetchProtectedData(
        `${API_BASE_URL}/api/dashboard/stats`
      );
      if (!response) return;
      const stats = await response.json();
      document.getElementById("stats-total-students").textContent =
        stats.totalStudents;
      document.getElementById("stats-present-today").textContent =
        stats.presentToday;
      document.getElementById("stats-late-today").textContent = stats.lateToday;
      document.getElementById("stats-sick-today").textContent = stats.sickToday;
      document.getElementById("stats-permission-today").textContent =
        stats.permissionToday;
      document.getElementById("stats-absent-today").textContent =
        stats.absentToday;
      const logContainer = document.getElementById("attendance-log-container");
      if (!stats.attendanceLog || stats.attendanceLog.length === 0) {
        logContainer.innerHTML = `<p class="text-center text-gray-500">Belum ada data siswa untuk ditampilkan.</p>`;
        return;
      }
      const statusStyles = {
        Present: "bg-green-100 text-green-700",
        Late: "bg-yellow-100 text-yellow-700",
        Absent: "bg-red-100 text-red-700",
        Sick: "bg-blue-100 text-blue-700",
        Permission: "bg-purple-100 text-purple-700",
      };
      const statusText = {
        Present: "Hadir",
        Late: "Terlambat",
        Absent: "Tidak Hadir",
        Sick: "Sakit",
        Permission: "Izin",
      };
      let logHTML = "";
      stats.attendanceLog.forEach((log) => {
        const time = log.check_in_time
          ? new Date(log.check_in_time).toLocaleTimeString("id-ID", {
              hour: "2-digit",
              minute: "2-digit",
            })
          : log.status === "Absent"
          ? "Tidak Hadir"
          : "---";
        const style = statusStyles[log.status] || "bg-gray-100 text-gray-700";
        logHTML += `<div class="flex justify-between items-center p-3 hover:bg-gray-50 rounded-lg"><div><p class="font-semibold text-gray-800">${
          log.name
        }</p><p class="text-sm text-gray-500">${time}</p></div><span class="text-xs font-semibold px-2 py-1 rounded-full ${style}">${
          statusText[log.status] || log.status
        }</span></div>`;
      });
      logContainer.innerHTML = logHTML;
    } catch (error) {
      console.error("Gagal memuat data dashboard:", error);
      if (pageContent)
        pageContent.innerHTML = `<p class="text-red-500">Gagal memuat data dashboard.</p>`;
    }
  },
  students: async () => {
    const studentListContainer = document.getElementById(
      "student-list-container"
    );
    if (!studentListContainer) return;
    studentListContainer.innerHTML = `<p>Memuat data siswa...</p>`;
    try {
      const response = await fetchProtectedData(`${API_BASE_URL}/api/students`);
      if (!response) return;
      const students = await response.json();
      if (students.length === 0) {
        studentListContainer.innerHTML = `<p class="text-center text-gray-500 mt-4">Belum ada data siswa.</p>`;
        return;
      }
      let studentListHTML = "";
      students.forEach((student) => {
        studentListHTML += `<div class="bg-white p-4 rounded-lg shadow flex justify-between items-center"><div><p class="font-semibold text-gray-800">${student.name}</p><p class="text-sm text-gray-500">${student.student_id_number}</p></div><div class="flex gap-2"><button class="edit-btn p-2 text-blue-500 hover:text-blue-700" data-id="${student.id}">Edit</button><button class="delete-btn p-2 text-red-500 hover:text-red-700" data-id="${student.id}" data-name="${student.name}">Hapus</button></div></div>`;
      });
      studentListContainer.innerHTML = studentListHTML;
    } catch (error) {
      studentListContainer.innerHTML = `<p class="text-red-500">${error.message}</p>`;
    }
  },
  scan: async () => {
    if (qrScanner)
      qrScanner
        .clear()
        .catch((err) => console.error("Gagal membersihkan scanner:", err));
    const scanResultDiv = document.getElementById("scan-result");
    function onScanSuccess(decodedText, decodedResult) {
      scanResultDiv.textContent = "Memproses...";
      scanResultDiv.className = "mt-4 text-center font-semibold text-blue-600";
      fetchProtectedData(`${API_BASE_URL}/api/attendance/scan`, {
        method: "POST",
        body: JSON.stringify({ qrCodeData: decodedText }),
      })
        .then((res) =>
          res ? res.json().then((data) => ({ ok: res.ok, data })) : null
        )
        .then((result) => {
          if (result && result.data) {
            if (result.data.action === "confirm_checkout") {
              checkoutMessage.textContent = result.data.message;
              confirmCheckoutButton.dataset.studentId = result.data.studentId;
              openModal(checkoutConfirmModal);
              scanResultDiv.textContent = "Menunggu konfirmasi checkout...";
            } else {
              scanResultDiv.textContent = result.data.message;
              scanResultDiv.className = result.ok
                ? "mt-4 text-center font-semibold text-green-600"
                : "mt-4 text-center font-semibold text-red-600";
            }
          }
        })
        .catch((err) => {
          scanResultDiv.textContent = err.message;
          scanResultDiv.className =
            "mt-4 text-center font-semibold text-red-600";
        });
    }
    qrScanner = new Html5Qrcode("qr-reader");
    qrScanner
      .start(
        { facingMode: "environment" },
        { fps: 5, qrbox: { width: 250, height: 250 } },
        onScanSuccess,
        () => {}
      )
      .catch((err) => {
        const qrReaderDiv = document.getElementById("qr-reader");
        if (qrReaderDiv)
          qrReaderDiv.innerHTML = `<p class="text-red-500 text-center p-4">Gagal memulai kamera.</p>`;
      });

    const studentSelect = document.getElementById("student-select");
    const manualForm = document.getElementById("manual-attendance-form");
    const manualFormMessage = document.getElementById("manual-form-message");
    const actionRadios = document.querySelectorAll(
      'input[name="manual-action"]'
    );
    const statusWrapper = document.getElementById("manual-status-wrapper");

    const handleActionChange = () => {
      const selectedAction = document.querySelector(
        'input[name="manual-action"]:checked'
      ).value;
      if (selectedAction === "checkout") {
        statusWrapper.classList.add("hidden");
      } else {
        statusWrapper.classList.remove("hidden");
      }
    };

    actionRadios.forEach((radio) =>
      radio.addEventListener("change", handleActionChange)
    );

    try {
      const response = await fetchProtectedData(`${API_BASE_URL}/api/students`);
      if (!response) throw new Error("Gagal mengambil daftar siswa");
      const students = await response.json();
      studentSelect.innerHTML = '<option value="">-- Pilih Siswa --</option>';
      students.forEach((student) => {
        const option = document.createElement("option");
        option.value = student.id;
        option.textContent = `${student.name} (${student.student_id_number})`;
        studentSelect.appendChild(option);
      });
    } catch (error) {
      studentSelect.innerHTML = `<option value="">Gagal memuat siswa</option>`;
    }

    manualForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      manualFormMessage.textContent = "";
      manualFormMessage.className = "text-sm";

      const studentId = studentSelect.value;
      const action = document.querySelector(
        'input[name="manual-action"]:checked'
      ).value;
      const status = document.getElementById("status-select").value;

      if (!studentId) {
        manualFormMessage.textContent = "Silakan pilih siswa terlebih dahulu.";
        manualFormMessage.classList.add("text-red-600");
        return;
      }

      try {
        const response = await fetchProtectedData(
          `${API_BASE_URL}/api/attendance/manual`,
          {
            method: "POST",
            body: JSON.stringify({ studentId, status, action }),
          }
        );
        const data = await response.json();
        if (!response.ok) throw new Error(data.message);

        manualFormMessage.textContent = data.message;
        manualFormMessage.classList.add("text-green-600");
        manualForm.reset();
        handleActionChange();
      } catch (error) {
        manualFormMessage.textContent = error.message;
        manualFormMessage.classList.add("text-red-600");
      }
    });
  },
};

// === Router & Manajemen View ===
async function router() {
  if (qrScanner && (qrScanner.getState() === 1 || qrScanner.getState() === 2)) {
    await qrScanner
      .stop()
      .catch((err) => console.error("Gagal menghentikan scanner:", err));
    qrScanner = null;
  }
  const hash = window.location.hash.substring(1) || "dashboard";
  const pageName = hash.split("?")[0];
  const template = document.getElementById(`template-${pageName}`);
  if (template) {
    pageContent.innerHTML = template.innerHTML;
    pageTitle.textContent =
      pageName.charAt(0).toUpperCase() + pageName.slice(1);
    if (pageLogic[pageName]) pageLogic[pageName]();
  }
  navLinks.forEach((link) => {
    link.classList.toggle(
      "text-indigo-600",
      link.getAttribute("href") === `#${hash}`
    );
    link.classList.toggle(
      "text-gray-500",
      link.getAttribute("href") !== `#${hash}`
    );
  });
}

function showView(viewName) {
  if (loginView && mainView) {
    loginView.classList.toggle("hidden", viewName !== "login");
    mainView.classList.toggle("hidden", viewName === "login");
  }
  if (viewName !== "login") {
    if (!window.location.hash) {
      window.location.hash = "#dashboard";
    } else {
      router();
    }
  }
}

// === Inisialisasi & Event Listeners ===
document.addEventListener("DOMContentLoaded", () => {
  loginView = document.getElementById("login-view");
  mainView = document.getElementById("main-view");
  pageContent = document.getElementById("page-content");
  pageTitle = document.getElementById("page-title");
  navLinks = document.querySelectorAll(".nav-link");
  addStudentModal = document.getElementById("add-student-modal");
  addStudentForm = document.getElementById("add-student-form");
  closeModalButton = document.getElementById("modal-close-button");
  editStudentModal = document.getElementById("edit-student-modal");
  editStudentForm = document.getElementById("edit-student-form");
  editModalCloseButton = document.getElementById("edit-modal-close-button");
  deleteConfirmModal = document.getElementById("delete-confirm-modal");
  studentNameToDelete = document.getElementById("student-name-to-delete");
  confirmDeleteButton = document.getElementById("confirm-delete-button");
  cancelDeleteButton = document.getElementById("cancel-delete-button");
  checkoutConfirmModal = document.getElementById("checkout-confirm-modal");
  checkoutMessage = document.getElementById("checkout-message");
  confirmCheckoutButton = document.getElementById("confirm-checkout-button");
  cancelCheckoutButton = document.getElementById("cancel-checkout-button");

  const loginForm = document.getElementById("login-form");
  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const username = e.target.username.value;
      const password = e.target.password.value;
      const errorMessageDiv = document.getElementById("error-message");
      errorMessageDiv.textContent = "";
      try {
        const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username, password }),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message);
        localStorage.setItem("authToken", data.token);
        showView("main");
      } catch (error) {
        errorMessageDiv.textContent = error.message;
      }
    });
  }
  document.body.addEventListener("click", async (e) => {
    if (e.target.id === "add-student-btn") openModal(addStudentModal);
    if (e.target.classList.contains("edit-btn")) {
      const studentId = e.target.dataset.id;
      const res = await fetchProtectedData(
        `${API_BASE_URL}/api/students/${studentId}`
      );
      if (!res) return;
      const { student } = await res.json();
      document.getElementById("edit-student-id").value = student.id;
      document.getElementById("edit-student-name").value = student.name;
      document.getElementById("edit-student-id-number").value =
        student.student_id_number;
      openModal(editStudentModal);
    }
    if (e.target.classList.contains("delete-btn")) {
      const studentId = e.target.dataset.id;
      const studentName = e.target.dataset.name;
      studentNameToDelete.textContent = studentName;
      confirmDeleteButton.dataset.id = studentId;
      openModal(deleteConfirmModal);
    }
  });
  if (addStudentModal) {
    closeModalButton.addEventListener("click", () =>
      closeModal(addStudentModal)
    );
    addStudentForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = document.getElementById("new-student-name").value;
      const student_id_number = document.getElementById("new-student-id").value;
      const modalErrorMessage = document.getElementById("modal-error-message");
      try {
        const response = await fetchProtectedData(
          `${API_BASE_URL}/api/students`,
          { method: "POST", body: JSON.stringify({ name, student_id_number }) }
        );
        const data = await response.json();
        if (!response.ok) throw new Error(data.message);
        alert("Siswa berhasil ditambahkan!");
        addStudentForm.reset();
        closeModal(addStudentModal);
        router();
      } catch (error) {
        modalErrorMessage.textContent = error.message;
      }
    });
  }
  if (editStudentModal) {
    editModalCloseButton.addEventListener("click", () =>
      closeModal(editStudentModal)
    );
    editStudentForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = document.getElementById("edit-student-id").value;
      const name = document.getElementById("edit-student-name").value;
      const student_id_number = document.getElementById(
        "edit-student-id-number"
      ).value;
      const modalErrorMessage = document.getElementById(
        "edit-modal-error-message"
      );
      modalErrorMessage.textContent = "";
      try {
        const response = await fetchProtectedData(
          `${API_BASE_URL}/api/students/${id}`,
          { method: "PUT", body: JSON.stringify({ name, student_id_number }) }
        );
        const data = await response.json();
        if (!response.ok) throw new Error(data.message);
        alert("Data siswa berhasil di-update!");
        closeModal(editStudentModal);
        router();
      } catch (error) {
        modalErrorMessage.textContent = error.message;
      }
    });
  }
  if (deleteConfirmModal) {
    cancelDeleteButton.addEventListener("click", () =>
      closeModal(deleteConfirmModal)
    );
    confirmDeleteButton.addEventListener("click", async (e) => {
      const id = e.target.dataset.id;
      try {
        const response = await fetchProtectedData(
          `${API_BASE_URL}/api/students/${id}`,
          { method: "DELETE" }
        );
        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.message);
        }
        alert("Siswa berhasil dihapus.");
        closeModal(deleteConfirmModal);
        router();
      } catch (error) {
        alert(`Gagal menghapus siswa: ${error.message}`);
        closeModal(deleteConfirmModal);
      }
    });
  }
  if (checkoutConfirmModal) {
    cancelCheckoutButton.addEventListener("click", () => {
      closeModal(checkoutConfirmModal);
      const scanResultDiv = document.getElementById("scan-result");
      if (scanResultDiv)
        scanResultDiv.textContent = "Arahkan kamera ke QR Code";
    });
    confirmCheckoutButton.addEventListener("click", async (e) => {
      const studentId = e.target.dataset.studentId;
      const scanResultDiv = document.getElementById("scan-result");
      try {
        const response = await fetchProtectedData(
          `${API_BASE_URL}/api/attendance/checkout`,
          { method: "POST", body: JSON.stringify({ studentId }) }
        );
        const data = await response.json();
        if (!response.ok) throw new Error(data.message);
        if (scanResultDiv) {
          scanResultDiv.textContent = data.message;
          scanResultDiv.className =
            "mt-4 text-center font-semibold text-green-600";
        }
      } catch (error) {
        if (scanResultDiv) {
          scanResultDiv.textContent = `Checkout Gagal: ${error.message}`;
          scanResultDiv.className =
            "mt-4 text-center font-semibold text-red-600";
        }
      } finally {
        closeModal(checkoutConfirmModal);
      }
    });
  }

  window.addEventListener("hashchange", router);

  // PERBAIKAN: Pindahkan blok ini ke bagian paling akhir
  if (localStorage.getItem("authToken")) {
    showView("main");
  } else {
    showView("login");
  }

  window.addEventListener("beforeunload", async () => {
    if (
      qrScanner &&
      (qrScanner.getState() === 1 || qrScanner.getState() === 2)
    ) {
      await qrScanner
        .stop()
        .catch((err) => console.error("Gagal menghentikan scanner:", err));
    }
  });
});
