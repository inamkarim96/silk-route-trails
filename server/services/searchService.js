// ============================================================
// MEILISEARCH INTEGRATION SERVICE
// Full-text search for destinations, tour packages, services, blog
// ============================================================

let _client = null;

function getMeiliClient() {
  if (_client) return _client;
  const host = process.env.MEILISEARCH_HOST || 'http://localhost:7700';
  const apiKey = process.env.MEILISEARCH_API_KEY || '';
  try {
    const { MeiliSearch } = require('meilisearch');
    _client = new MeiliSearch({ host, apiKey });
    return _client;
  } catch (err) {
    console.warn('Meilisearch client not available:', err.message);
    return null;
  }
}

// ----------------------------------------------------------------
// INDEX CONFIGURATION
// ----------------------------------------------------------------
const INDEX_CONFIG = {
  destinations: {
    primaryKey: 'id',
    searchableAttributes: ['name', 'shortDescription', 'detailedDescription', 'region', 'activities', 'bestSeason', 'altitude'],
    filterableAttributes: ['region', 'difficulty', 'isFeatured', 'status'],
    sortableAttributes: ['name', 'createdAt'],
    displayedAttributes: ['id', 'name', 'slug', 'shortDescription', 'featuredImage', 'region', 'bestSeason', 'difficulty', 'altitude', 'isFeatured', 'activities'],
  },
  'tour-packages': {
    primaryKey: 'id',
    searchableAttributes: ['title', 'shortDescription', 'fullDescription', 'destinationName', 'category', 'includedServices'],
    filterableAttributes: ['category', 'difficulty', 'currency', 'isFeatured', 'isPopular', 'status', 'durationDays', 'startingPrice'],
    sortableAttributes: ['title', 'startingPrice', 'durationDays', 'createdAt'],
    displayedAttributes: ['id', 'title', 'slug', 'shortDescription', 'mainImage', 'destinationName', 'duration', 'durationDays', 'startingPrice', 'currency', 'category', 'difficulty', 'isFeatured', 'isPopular'],
  },
  services: {
    primaryKey: 'id',
    searchableAttributes: ['name', 'description', 'category'],
    filterableAttributes: ['category', 'pricingType', 'availability', 'status'],
    sortableAttributes: ['name', 'price', 'createdAt'],
    displayedAttributes: ['id', 'name', 'slug', 'description', 'category', 'price', 'currency', 'pricingType', 'availability', 'image'],
  },
  blog: {
    primaryKey: 'id',
    searchableAttributes: ['title', 'excerpt', 'content', 'categoryName', 'tags'],
    filterableAttributes: ['categoryName', 'status', 'authorName'],
    sortableAttributes: ['title', 'publishedAt', 'createdAt'],
    displayedAttributes: ['id', 'title', 'slug', 'excerpt', 'featuredImage', 'categoryName', 'authorName', 'publishedAt'],
  },
};

// ----------------------------------------------------------------
// SETUP INDEXES (call on server start)
// ----------------------------------------------------------------
async function setupIndexes() {
  const client = getMeiliClient();
  if (!client) {
    console.log('Meilisearch not configured — full-text search disabled.');
    return false;
  }

  try {
    for (const [indexName, config] of Object.entries(INDEX_CONFIG)) {
      const index = client.index(indexName);
      await index.updateSettings({
        searchableAttributes: config.searchableAttributes,
        filterableAttributes: config.filterableAttributes,
        sortableAttributes: config.sortableAttributes,
        displayedAttributes: config.displayedAttributes,
      });
    }
    console.log('Meilisearch indexes configured.');
    return true;
  } catch (err) {
    console.warn('Meilisearch setup error:', err.message);
    return false;
  }
}

// ----------------------------------------------------------------
// DOCUMENT SYNC
// ----------------------------------------------------------------
function _toMeiliDoc(doc) {
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  obj.id = obj._id?.toString() || obj.id;
  delete obj._id;
  delete obj.__v;
  return obj;
}

async function indexDocument(indexName, doc) {
  const client = getMeiliClient();
  if (!client) return;
  try {
    await client.index(indexName).addDocuments([_toMeiliDoc(doc)]);
  } catch (err) {
    console.warn(`Meilisearch index ${indexName} error:`, err.message);
  }
}

async function removeDocument(indexName, docId) {
  const client = getMeiliClient();
  if (!client) return;
  try {
    await client.index(indexName).deleteDocument(docId.toString());
  } catch (err) {
    console.warn(`Meilisearch remove ${indexName} error:`, err.message);
  }
}

async function reindexAll(indexName, documents) {
  const client = getMeiliClient();
  if (!client) return;
  try {
    const docs = documents.map(_toMeiliDoc);
    await client.index(indexName).deleteAllDocuments();
    if (docs.length) await client.index(indexName).addDocuments(docs);
    console.log(`Meilisearch: reindexed ${docs.length} docs in "${indexName}"`);
  } catch (err) {
    console.warn(`Meilisearch reindex ${indexName} error:`, err.message);
  }
}

// ----------------------------------------------------------------
// SEARCH
// ----------------------------------------------------------------
async function search(indexName, query, options = {}) {
  const client = getMeiliClient();
  if (!client) {
    return { hits: [], estimatedTotalHits: 0, fallback: true };
  }

  try {
    const searchParams = {
      limit: options.limit || 20,
      offset: options.offset || 0,
    };

    if (options.filter) searchParams.filter = options.filter;
    if (options.sort) searchParams.sort = options.sort;
    if (options.facets) searchParams.facets = options.facets;
    if (options.attributesToHighlight) searchParams.attributesToHighlight = options.attributesToHighlight;

    return await client.index(indexName).search(query, searchParams);
  } catch (err) {
    console.warn(`Meilisearch search error:`, err.message);
    return { hits: [], estimatedTotalHits: 0, fallback: true, error: err.message };
  }
}

// ----------------------------------------------------------------
// GLOBAL SEARCH (across all indexes)
// ----------------------------------------------------------------
async function globalSearch(query, options = {}) {
  const client = getMeiliClient();
  if (!client) return { results: [], fallback: true };

  try {
    const result = await client.multiSearch({
      queries: Object.keys(INDEX_CONFIG).map(indexUid => ({
        indexUid,
        q: query,
        limit: options.limitPerIndex || 5,
        filter: options.publishedOnly !== false ? 'status = published' : undefined,
      })),
    });
    return { results: result.results };
  } catch (err) {
    console.warn('Meilisearch global search error:', err.message);
    return { results: [], fallback: true, error: err.message };
  }
}

module.exports = {
  setupIndexes,
  indexDocument,
  removeDocument,
  reindexAll,
  search,
  globalSearch,
};
