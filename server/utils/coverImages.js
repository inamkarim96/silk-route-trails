// Public cards look best with a photo. When an editor has only uploaded a
// destination image (or a gallery), derive a cover from that existing admin
// content instead of shipping placeholder artwork.
function firstImage(...values) {
  for (const value of values) {
    if (Array.isArray(value)) {
      const found = firstImage(...value);
      if (found) return found;
    } else if (typeof value === 'string' && value.trim()) {
      return value.trim();
    }
  }
  return '';
}

function destinationCoverImage(destination, fallback = '') {
  if (!destination || typeof destination !== 'object') return firstImage(fallback);
  return firstImage(destination.featuredImage, destination.gallery, fallback);
}

function withTourCoverImages(tours, fallback = '') {
  return (tours || []).map((tour) => {
    const destination = tour.destinationId && typeof tour.destinationId === 'object' ? tour.destinationId : null;
    const destinationImage = firstImage(destination?.featuredImage, destination?.gallery);
    return {
      ...tour,
      destinationImage,
      coverImage: firstImage(tour.mainImage, tour.additionalImages, destinationImage, fallback),
    };
  });
}

function withDestinationCoverImages(destinations, fallback = '') {
  return (destinations || []).map((destination) => ({
    ...destination,
    coverImage: destinationCoverImage(destination, fallback),
  }));
}

module.exports = {
  firstImage,
  destinationCoverImage,
  withTourCoverImages,
  withDestinationCoverImages,
};
