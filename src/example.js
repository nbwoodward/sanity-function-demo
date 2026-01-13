import 'dotenv/config'
import { createSanityClient, listenToQuery, listenToDocuments, listenToQueries } from './listener.js'

// Create the Sanity client
const client = createSanityClient({
  projectId: process.env.SANITY_PROJECT_ID,
  dataset: process.env.SANITY_DATASET || 'production',
  token: process.env.SANITY_TOKEN, // Optional: needed for draft documents
})

console.log('Starting Sanity document listener...')
console.log(`Project: ${process.env.SANITY_PROJECT_ID}`)
console.log(`Dataset: ${process.env.SANITY_DATASET || 'production'}`)
console.log('')

// Listen to story.editorial documents
const editorialListener = listenToQuery(client, `_type == "story.editorial"`, {}, {
  onMutation: (event) => {
    console.log('\n=== Story Editorial Updated ===')
    console.log(`Document ID: ${event.documentId}`)
    console.log(`Action: ${event.transition}`)
    if (event.result) {
      console.log(`Title: ${event.result.title || '(no title)'}`)
    }
    console.log('===============================\n')
  },
  onWelcome: () => {
    console.log('Now listening for story.editorial changes...')
  },
  onError: (err) => {
    console.error('Editorial listener error:', err)
  },
  includeResult: true,
})

// Example 2: Listen to documents with a complex filter
// Uncomment to use:
/*
const recentDraftsListener = listenToQuery(
  client,
  `_type == "post" && _id match "drafts.*" && dateTime(_updatedAt) > dateTime(now()) - 60*60*24`,
  {},
  {
    onMutation: (event) => {
      console.log('\n=== Recent Draft Updated ===')
      console.log(`Document: ${event.documentId}`)
      console.log(`Transition: ${event.transition}`)
      console.log('============================\n')
    },
  }
)
*/

// Example 3: Listen to specific document IDs (like desk tool does for open documents)
// Uncomment and add your document IDs:
/*
const specificDocsListener = listenToDocuments(
  client,
  ['document-id-1', 'document-id-2'],
  {
    onMutation: (event) => {
      console.log(`Specific document changed: ${event.documentId}`)
    },
  }
)
*/

// Example 4: Listen to multiple query filters at once
// Uncomment to use:
/*
const multiListener = listenToQueries(client, [
  {
    filter: `_type == "post"`,
    params: {},
    options: {
      onMutation: (e) => console.log(`Post: ${e.documentId} ${e.transition}`),
    },
  },
  {
    filter: `_type == "author"`,
    params: {},
    options: {
      onMutation: (e) => console.log(`Author: ${e.documentId} ${e.transition}`),
    },
  },
])
*/

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\nShutting down...')
  editorialListener.unsubscribe()
  // recentDraftsListener.unsubscribe()
  // specificDocsListener.unsubscribe()
  // multiListener.unsubscribe()
  process.exit(0)
})

console.log('\nPress Ctrl+C to stop listening.\n')
