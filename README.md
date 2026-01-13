# Sanity Functions - Real-time Document Listener

A Node.js library for subscribing to real-time Sanity document changes using GROQ queries. This mimics the functionality used by Sanity's desk tool to keep document lists updated in real-time.

## How It Works

This library uses Sanity's `client.listen()` API, which establishes a Server-Sent Events (SSE) connection to receive mutation events. This is the same mechanism Sanity's desk tool uses for:

- Keeping document lists updated
- Real-time collaborative editing
- Detecting when documents appear, update, or disappear

### Event Types

- **welcome**: Connection established successfully
- **mutation**: A document matching your query was created, updated, or deleted
- **reconnect**: Connection was lost and is reconnecting

### Mutation Transitions

- **appear**: Document now matches the query (created or modified to match)
- **update**: Document was modified but still matches the query
- **disappear**: Document no longer matches the query (deleted or modified)

## Installation

```bash
npm install
```

## Configuration

Copy `.env.example` to `.env` and configure:

```bash
cp .env.example .env
```

Required variables:
- `SANITY_PROJECT_ID`: Your Sanity project ID
- `SANITY_DATASET`: Dataset name (default: "production")
- `SANITY_TOKEN`: (Optional) API token for draft document access

## Usage

### Basic Example

```javascript
import { createSanityClient, listenToQuery } from 'sanity-functions'

const client = createSanityClient({
  projectId: 'your-project-id',
  dataset: 'production',
})

// Listen for all post documents
const subscription = listenToQuery(client, `_type == "post"`, {}, {
  onMutation: (event) => {
    console.log(`Document ${event.transition}: ${event.documentId}`)
    console.log('New content:', event.result)
  },
  onWelcome: () => console.log('Connected!'),
  onReconnect: () => console.log('Reconnecting...'),
  onError: (err) => console.error('Error:', err),
})

// Later: stop listening
subscription.unsubscribe()
```

### Listen with GROQ Parameters

```javascript
listenToQuery(
  client,
  `_type == $type && category == $category`,
  { type: 'post', category: 'tech' },
  { onMutation: handleMutation }
)
```

### Listen to Specific Documents

```javascript
import { listenToDocuments } from 'sanity-functions'

// Like Sanity desk does for open documents
listenToDocuments(client, ['doc-id-1', 'doc-id-2'], {
  onMutation: (event) => {
    console.log(`${event.documentId} changed`)
  },
})
```

### Listen to Multiple Queries

```javascript
import { listenToQueries } from 'sanity-functions'

const subscription = listenToQueries(client, [
  {
    filter: `_type == "post"`,
    options: { onMutation: handlePostChange },
  },
  {
    filter: `_type == "author"`,
    options: { onMutation: handleAuthorChange },
  },
])
```

### Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `onMutation` | function | - | Called when a document changes |
| `onWelcome` | function | - | Called when connection established |
| `onReconnect` | function | - | Called when reconnecting |
| `onError` | function | - | Called on errors |
| `includeResult` | boolean | true | Include full document in event |
| `includePreviousRevision` | boolean | false | Include previous document state |
| `visibility` | string | 'query' | 'query' or 'transaction' |
| `throttleMs` | number | 0 | Throttle rapid mutations |

### Visibility Options

- `'query'`: Event fires when document is queryable (recommended)
- `'transaction'`: Event fires immediately after mutation (may have consistency issues)

## Running the Example

```bash
npm run example
```

This will start listening for changes to `post` documents and log updates to the console.

## API Reference

### `createSanityClient(config)`

Creates a configured Sanity client.

```typescript
config: {
  projectId: string
  dataset: string
  apiVersion?: string  // Default: '2024-01-01'
  token?: string       // Required for drafts
}
```

### `listenToQuery(client, groqFilter, params, options)`

Subscribe to document changes matching a GROQ filter.

- `groqFilter`: GROQ filter expression (without `*[]` wrapper)
- `params`: GROQ query parameters
- `options`: Listener configuration

Returns: `{ unsubscribe: () => void }`

### `listenToDocuments(client, documentIds, options)`

Subscribe to changes for specific document IDs.

### `listenToQueries(client, queries)`

Subscribe to multiple queries simultaneously.
