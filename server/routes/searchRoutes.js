const express = require('express');
const { authenticate, requireRole } = require('../middleware/auth');
const searchService = require('../services/searchService');
const { Destination, TourPackage, Service } = require('../models/CatalogModels');
const { BlogPost } = require('../models/CmsModels');

const router = express.Router();

// ================================================================
// PUBLIC: Global search
// ================================================================
router.get('/search', async (req, res, next) => {
  try {
    const { q, limit } = req.query;
    if (!q || !q.trim()) return res.json({ success: true, data: { results: [] } });

    const result = await searchService.globalSearch(q, {
      limitPerIndex: Number(limit) || 5,
      publishedOnly: true,
    });

    // If Meilisearch is not available, fall back to MongoDB text search
    if (result.fallback) {
      const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      const filter = { status: 'published', deletedAt: null };

      const [destinations, packages, services, blog] = await Promise.all([
        Destination.find({ ...filter, $or: [{ name: regex }, { shortDescription: regex }, { region: regex }] })
          .select('name slug shortDescription featuredImage region bestSeason')
          .limit(5).lean(),
        TourPackage.find({ ...filter, $or: [{ title: regex }, { shortDescription: regex }, { destinationName: regex }] })
          .select('title slug shortDescription mainImage destinationName duration startingPrice currency')
          .limit(5).lean(),
        Service.find({ ...filter, $or: [{ name: regex }, { description: regex }] })
          .select('name slug description category price currency pricingType')
          .limit(5).lean(),
        BlogPost.find({ status: 'published', deletedAt: null, $or: [{ title: regex }, { excerpt: regex }] })
          .select('title slug excerpt featuredImage categoryName')
          .limit(5).lean(),
      ]);

      return res.json({
        success: true,
        data: {
          results: [
            { indexUid: 'destinations', hits: destinations, estimatedTotalHits: destinations.length },
            { indexUid: 'tour-packages', hits: packages, estimatedTotalHits: packages.length },
            { indexUid: 'services', hits: services, estimatedTotalHits: services.length },
            { indexUid: 'blog', hits: blog, estimatedTotalHits: blog.length },
          ],
          fallback: true,
        },
      });
    }

    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

// ================================================================
// PUBLIC: Search within a specific index
// ================================================================
router.get('/search/:index', async (req, res, next) => {
  try {
    const { index } = req.params;
    const { q, filter, sort, limit, offset } = req.query;

    const result = await searchService.search(index, q || '', {
      filter: filter || undefined,
      sort: sort ? sort.split(',') : undefined,
      limit: Number(limit) || 20,
      offset: Number(offset) || 0,
    });

    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

// ================================================================
// ADMIN: Reindex
// ================================================================
router.post('/admin/search/reindex', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const filter = { deletedAt: null };
    const [destinations, packages, services, blogPosts] = await Promise.all([
      Destination.find(filter).lean(),
      TourPackage.find(filter).lean(),
      Service.find(filter).lean(),
      BlogPost.find({ deletedAt: null }).lean(),
    ]);

    await Promise.all([
      searchService.reindexAll('destinations', destinations),
      searchService.reindexAll('tour-packages', packages),
      searchService.reindexAll('services', services),
      searchService.reindexAll('blog', blogPosts),
    ]);

    res.json({
      success: true,
      message: 'Reindex complete.',
      counts: {
        destinations: destinations.length,
        packages: packages.length,
        services: services.length,
        blog: blogPosts.length,
      },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
