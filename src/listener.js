import { createClient } from '@sanity/client'

/**
 * Creates a Sanity client configured for listening to document changes
 */
export function createSanityClient(config) {
  return createClient({
    projectId: config.projectId,
    dataset: config.dataset,
    apiVersion: config.apiVersion || '2024-01-01',
    useCdn: false, // Must be false for real-time listening
    token: config.token, // Optional: needed for draft documents
  })
}

/**
 * Subscribes to document changes matching a GROQ query filter.
 *
 * This mimics Sanity's desk tool real-time functionality by using
 * the client.listen() API which establishes a Server-Sent Events
 * connection to receive mutation events.
 *
 * @param {SanityClient} client - Sanity client instance
 * @param {string} groqFilter - GROQ filter expression (e.g., "_type == 'post'")
 * @param {Object} params - Optional GROQ parameters
 * @param {Object} options - Listener options
 * @returns {Object} Subscription with unsubscribe method
 */
export function listenToQuery(client, groqFilter, params = {}, options = {}) {
  const {
    onMutation,
    onWelcome,
    onReconnect,
    onError,
    includeResult = true,
    includePreviousRevision = false,
    visibility = 'query', // 'query' waits for document to be queryable
    throttleMs = 0,
  } = options

  // Construct the full GROQ query
  const query = `*[${groqFilter}]`

  // Track state for throttling
  let lastEmit = 0
  let pendingMutation = null
  let throttleTimer = null

  const subscription = client.listen(query, params, {
    events: ['welcome', 'mutation', 'reconnect'],
    includeResult,
    includePreviousRevision,
    visibility,
    tag: 'sanity-functions.listener',
  }).subscribe({
    next: (event) => {
      switch (event.type) {
        case 'welcome':
          console.log('[Listener] Connection established')
          onWelcome?.(event)
          break

        case 'mutation':
          // Handle throttling if configured
          if (throttleMs > 0) {
            const now = Date.now()
            if (now - lastEmit >= throttleMs) {
              lastEmit = now
              emitMutation(event)
            } else {
              // Queue for trailing emit
              pendingMutation = event
              if (!throttleTimer) {
                throttleTimer = setTimeout(() => {
                  if (pendingMutation) {
                    lastEmit = Date.now()
                    emitMutation(pendingMutation)
                    pendingMutation = null
                  }
                  throttleTimer = null
                }, throttleMs - (now - lastEmit))
              }
            }
          } else {
            emitMutation(event)
          }
          break

        case 'reconnect':
          console.log('[Listener] Reconnecting...')
          onReconnect?.(event)
          break
      }
    },
    error: (err) => {
      console.error('[Listener] Error:', err.message)
      onError?.(err)
    },
  })

  function emitMutation(event) {
    const mutationInfo = {
      type: 'mutation',
      documentId: event.documentId,
      transition: event.transition, // 'update', 'appear', or 'disappear'
      result: event.result,
      previousRevision: event.previous,
      transactionId: event.transactionId,
      timestamp: event.timestamp,
      identity: event.identity,
    }

    console.log(`[Listener] Document ${event.transition}: ${event.documentId}`)
    onMutation?.(mutationInfo)
  }

  return {
    unsubscribe: () => {
      if (throttleTimer) {
        clearTimeout(throttleTimer)
      }
      subscription.unsubscribe()
      console.log('[Listener] Unsubscribed')
    },
  }
}

/**
 * Listen to multiple GROQ queries simultaneously.
 * Useful for monitoring different document types with different handlers.
 */
export function listenToQueries(client, queries) {
  const subscriptions = queries.map(({ filter, params, options }) =>
    listenToQuery(client, filter, params, options)
  )

  return {
    unsubscribe: () => {
      subscriptions.forEach((sub) => sub.unsubscribe())
    },
  }
}

/**
 * Listen for changes to specific document IDs.
 * This is similar to how Sanity's desk tool monitors open documents.
 */
export function listenToDocuments(client, documentIds, options = {}) {
  const filter = `_id in $ids`
  const params = { ids: documentIds }

  return listenToQuery(client, filter, params, options)
}
