// macOS-Inspired Notification System with Progress Indicators
export class NotificationSystem {
    constructor() {
        this.notifications = [];
        this.container = null;
        this.init();
    }

    init() {
        // Use the splash screen's notification area if it exists
        this.container = document.getElementById('notification-area');
        if (!this.container) {
            // Fallback: create notification container
            this.container = document.createElement('div');
            this.container.id = 'notification-container';
            this.container.className = 'notification-container';
            document.body.appendChild(this.container);
        }
    }

    show(notification) {
        const notificationElement = this.createNotificationElement(notification);
        this.container.appendChild(notificationElement);

        // Add entrance animation
        setTimeout(() => {
            notificationElement.classList.add('show');
        }, 10);

        // Auto-remove after duration with progress indicator
        if (notification.duration !== 0) {
            this.startProgressIndicator(notificationElement, notification.duration || 5000);
        }

        return notificationElement;
    }

    createNotificationElement(notification) {
        const element = document.createElement('div');
        element.className = `notification ${notification.type}`;
        
        element.innerHTML = `
            <div class="notification-title">${notification.title}</div>
            <div class="notification-message">${notification.message}</div>
            ${notification.action ? `
                <button class="notification-action" data-action="${notification.actionType}">
                    ${notification.action}
                </button>
            ` : ''}
        `;

        // Add event listeners
        if (notification.action) {
            const actionBtn = element.querySelector('.notification-action');
            actionBtn.addEventListener('click', () => {
                if (notification.onAction) {
                    notification.onAction();
                }
                this.remove(element);
            });
        }

        return element;
    }

    startProgressIndicator(element, duration) {
        // Auto-remove after duration
        setTimeout(() => {
            this.remove(element);
        }, duration);
    }

    remove(element) {
        element.classList.add('hiding');
        setTimeout(() => {
            if (element.parentNode) {
                element.parentNode.removeChild(element);
            }
        }, 300); // Match the CSS transition duration
    }

    clear() {
        this.container.innerHTML = '';
    }

    // Convenience methods with modern durations
    success(title, message, action = null, onAction = null) {
        return this.show({
            type: 'success',
            title,
            message,
            action,
            onAction,
            duration: 4000
        });
    }

    error(title, message, action = null, onAction = null) {
        return this.show({
            type: 'error',
            title,
            message,
            action,
            onAction,
            duration: 0 // Don't auto-remove errors
        });
    }

    warning(title, message, action = null, onAction = null) {
        return this.show({
            type: 'warning',
            title,
            message,
            action,
            onAction,
            duration: 6000
        });
    }

    info(title, message, action = null, onAction = null) {
        return this.show({
            type: 'info',
            title,
            message,
            action,
            onAction,
            duration: 5000
        });
    }
}
