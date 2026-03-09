function showToast(type, message) {
  const existingToasts = document.querySelectorAll('.toast');
  existingToasts.forEach(toast => toast.remove());

  let toastContainer = document.getElementById('toast-container');
  if (!toastContainer) {
    toastContainer = document.createElement('div');
    toastContainer.id = 'toast-container';
    toastContainer.className = 'toast-container position-fixed top-0 end-0 p-3';
    toastContainer.style.zIndex = '1055';
    document.body.appendChild(toastContainer);
  }

  let bgClass, iconClass, iconColor;
  switch (type) {
    case 'success':
      bgClass = 'bg-success';
      iconClass = 'fas fa-check-circle';
      iconColor = 'text-white';
      break;
    case 'error':
      bgClass = 'bg-danger';
      iconClass = 'fas fa-exclamation-circle';
      iconColor = 'text-white';
      break;
    case 'warning':
      bgClass = 'bg-warning';
      iconClass = 'fas fa-exclamation-triangle';
      iconColor = 'text-dark';
      break;
    case 'info':
      bgClass = 'bg-info';
      iconClass = 'fas fa-info-circle';
      iconColor = 'text-white';
      break;
    default:
      bgClass = 'bg-primary';
      iconClass = 'fas fa-info-circle';
      iconColor = 'text-white';
  }

  const toastElement = document.createElement('div');
  toastElement.className = `toast ${bgClass} text-white border-0`;
  toastElement.setAttribute('role', 'alert');
  toastElement.setAttribute('aria-live', 'assertive');
  toastElement.setAttribute('aria-atomic', 'true');
  toastElement.setAttribute('data-bs-autohide', 'true');
  toastElement.setAttribute('data-bs-delay', '5000');

  toastElement.innerHTML = `
    <div class="toast-header ${bgClass} text-white border-0">
      <i class="${iconClass} ${iconColor} me-2"></i>
      <strong class="me-auto">TrendChase</strong>
      <button type="button" class="btn-close btn-close-white" data-bs-dismiss="toast" aria-label="Close"></button>
    </div>
    <div class="toast-body">
      ${message}
    </div>
  `;

  toastContainer.appendChild(toastElement);

  const toast = new bootstrap.Toast(toastElement);
  toast.show();

  toastElement.addEventListener('hidden.bs.toast', function () {
    toastElement.remove();
  });
}

function checkFlashMessage() {
  const flashData = document.querySelector('[data-flash-message]');
  if (flashData) {
    const flashMessage = JSON.parse(flashData.getAttribute('data-flash-message'));
    if (flashMessage && flashMessage.type && flashMessage.message) {
      showToast(flashMessage.type, flashMessage.message);
    }
  }
}

document.addEventListener('DOMContentLoaded', function() {
  checkFlashMessage();
});

function showModal(modalId) {
  const modal = new bootstrap.Modal(document.getElementById(modalId));
  modal.show();
}

function hideModal(modalId) {
  const modal = bootstrap.Modal.getInstance(document.getElementById(modalId));
  if (modal) {
    modal.hide();
  }
}

window.showToast = showToast;
window.checkFlashMessage = checkFlashMessage;
window.showModal = showModal;
window.hideModal = hideModal;
