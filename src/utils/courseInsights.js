/**
 * Human-readable explanations for browse, recommendations, and analytics.
 * Keeps copy consistent across user browse + admin student views.
 */

const COMPLETED_STATUSES = ['completed', 'verified'];

export function explainEnrollmentStatus(status) {
  switch (status) {
    case 'verified':
      return 'Admin verified your completion — counts toward verified progress.';
    case 'completed':
      return 'Marked complete — submit certificate or wait for verification.';
    case 'enrolled':
      return 'Approved by admin — you can work through the course now.';
    case 'sent':
      return 'Course shared with you — open the link to get started.';
    case 'requested':
      return 'Waiting for admin approval before you can start.';
    case 'rejected':
      return 'Request was declined — you can re-request from Browse.';
    default:
      return '';
  }
}

/**
 * @param {object} opts
 * @param {string|null|undefined} opts.userDomain - logged-in student's domain (null for admin-only views)
 * @param {string|undefined} opts.courseDomain
 * @param {number} opts.assigned
 * @param {number} opts.completed
 * @param {string|null|undefined} opts.myStatus - this user's enrollment status for the course
 */
export function buildCourseInsights({
  userDomain,
  courseDomain,
  assigned = 0,
  completed = 0,
  myStatus = null,
}) {
  const domainMatch = Boolean(
    userDomain &&
      courseDomain &&
      courseDomain.toLowerCase() === userDomain.toLowerCase()
  );

  const lines = [];
  if (domainMatch) {
    lines.push(`Matches your study domain (${courseDomain}).`);
  }
  if (completed > 0) {
    lines.push(
      `${completed} learner${completed === 1 ? '' : 's'} completed this — strong signal it is finishable.`
    );
  } else {
    lines.push('No completions yet — good for early adopters.');
  }
  if (assigned > 0) {
    lines.push(
      `${assigned} active enrollment${assigned === 1 ? '' : 's'} (in progress or done).`
    );
  }

  const whyRankedGlobally =
    completed > 0
      ? `High on the list because ${completed} student${completed === 1 ? '' : 's'} finished it.`
      : assigned > 0
        ? `Ranked by participation (${assigned} on the roster).`
        : 'New or quiet course — rankings will shift as people enroll.';

  const whyInBrowseOrder = domainMatch
    ? 'Shown first in Browse: domain match, then by completions and enrollments.'
    : 'Sorted after domain matches; order reflects completions and active seats.';

  let yourStatusLine = null;
  if (myStatus && COMPLETED_STATUSES.includes(myStatus)) {
    yourStatusLine =
      myStatus === 'verified'
        ? 'You have verified completion on this course.'
        : 'You have marked this course complete.';
  } else if (myStatus === 'enrolled' || myStatus === 'sent') {
    yourStatusLine = 'You are on this course — keep going.';
  } else if (myStatus === 'requested') {
    yourStatusLine = 'Your request is pending admin review.';
  }

  return {
    domainMatch,
    lines,
    whyRankedGlobally,
    whyInBrowseOrder,
    yourStatusLine,
    /** Short label for cards and tables */
    popularityLabel:
      completed > 0
        ? `${completed} completed org-wide`
        : assigned > 0
          ? `${assigned} on roster`
          : 'New',
  };
}
