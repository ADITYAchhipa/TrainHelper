importScripts('https://www.gstatic.com/firebasejs/10.17.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.17.0/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: 'dummy',
  authDomain: 'dummy',
  projectId: 'dummy',
  messagingSenderId: 'dummy',
  appId: 'dummy'
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage(function(payload) {
  const title = payload.notification.title || 'Train Alert';
  const options = { body: payload.notification.body, icon: '/favicon.ico' };
  self.registration.showNotification(title, options);
});
