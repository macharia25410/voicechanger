// In-memory job store
// For production, use a database like PostgreSQL
const jobs = new Map();

const jobsStore = {
  // Create a new job record
  createJob: (id, data) => {
    jobs.set(id, {
      id,
      status: 'pending',
      progress: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
      ...data
    });
    return jobs.get(id);
  },

  // Get job by ID
  getJob: (id) => {
    return jobs.get(id) || null;
  },

  // Update job
  updateJob: (id, updates) => {
    const job = jobs.get(id);
    if (!job) return null;
    const updated = {
      ...job,
      ...updates,
      updatedAt: new Date()
    };
    jobs.set(id, updated);
    return updated;
  },

  // Delete job (for cleanup)
  deleteJob: (id) => {
    return jobs.delete(id);
  },

  // Get all jobs
  getAllJobs: () => {
    return Array.from(jobs.values());
  },

  // Clean up old jobs (30 days old)
  cleanup: () => {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    for (const [id, job] of jobs.entries()) {
      if (job.createdAt < thirtyDaysAgo) {
        jobs.delete(id);
      }
    }
  }
};

module.exports = jobsStore;
