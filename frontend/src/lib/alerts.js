import Swal from 'sweetalert2';

const alertDialog = Swal.mixin({
    theme: 'light',
    heightAuto: false,
    buttonsStyling: false,
    customClass: { popup: 'hotel-alert' }
});

export const isAlertOpen = () => Boolean(Swal.getContainer());

function openDialog(icon, {
    title,
    message = '',
    confirmButtonText = 'OK',
    cancelButtonText = 'Cancel',
    destructive = false
}, confirmation = false) {
    return alertDialog.fire({
        icon,
        titleText: title,
        text: message,
        showCancelButton: confirmation,
        focusCancel: confirmation,
        // SweetAlert2 parses button captions as HTML by default.
        willOpen(popup) {
            const confirm = popup.querySelector('.swal2-confirm');
            confirm.textContent = confirmButtonText;
            confirm.classList.toggle('is-destructive', destructive);
            popup.querySelector('.swal2-cancel').textContent = cancelButtonText;
        }
    });
}

function notification(icon, title) {
    return (options = {}) => openDialog(icon, {
        title,
        ...(typeof options === 'string' ? { message: options } : options)
    });
}

export const showSuccess = notification('success', 'Success');
export const showError = notification('error', 'Something went wrong');
export const showWarning = notification('warning', 'Warning');
export const showInfo = notification('info', 'Information');

export async function showConfirmation(options = {}) {
    const result = await openDialog('question', {
        title: 'Are you sure?',
        confirmButtonText: 'Confirm',
        ...options
    }, true);

    return result.isConfirmed;
}

export function confirmLogout(options = {}) {
    return showConfirmation({
        title: 'Log out?',
        message: 'Are you sure you want to log out?',
        confirmButtonText: 'Log out',
        destructive: true,
        ...options
    });
}
