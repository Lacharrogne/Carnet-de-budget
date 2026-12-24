/* Notifications : réception et ouverture. Fichier identique dans les 3 carnets. */
self.addEventListener('push', (event) => {
  let message = {}
  try {
    message = event.data.json()
  } catch {
    // Contenu illisible : le navigateur exige quand même une notification.
  }
  event.waitUntil(
    self.registration.showNotification(message.title || 'Rappel de votre carnet', {
      body: message.body || '',
      icon: '/icon-192.png',
      tag: 'rappel-du-jour',
      data: { url: message.url || '/' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = new URL(event.notification.data?.url || '/', self.location.origin)
  // Jamais une adresse extérieure.
  const url = target.origin === self.location.origin ? target.href : self.location.origin
  event.waitUntil(
    (async () => {
      const pages = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      for (const page of pages) {
        try {
          await page.focus()
          await page.navigate(url)
          return
        } catch {
          // Page fermée entre-temps ou pas encore prise en main.
        }
      }
      await self.clients.openWindow(url)
    })(),
  )
})
