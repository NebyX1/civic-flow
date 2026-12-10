interface Notification {
  intent: 'success' | 'error';
  message: string;
}

const listeners = new Set<(notification: Notification) => void>();

export const subscribeNotifications = (listener: (notification: Notification) => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

const publish = (intent: Notification['intent'], message: string) => {
  listeners.forEach((listener) => listener({ intent, message }));
};

export const toast = {
  success: (message: string) => publish('success', message),
  error: (message: string) => publish('error', message),
};
