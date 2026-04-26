import MlRunMetadata from '../../../models/mlRunMetadata.model.js';
import { runTraining } from '../../../ml/train.js';

// POST /api/v1/admin/ml/train — runs synchronously (demo-friendly).
export const trainMlNow = async (req, res) => {
    try {
        const result = await runTraining();
        if (!result.ok) {
            return res.status(409).json({ message: result.reason });
        }
        res.status(200).json({
            message: 'ML training run completed.',
            data: result.meta,
        });
    } catch (error) {
        console.error('Error running ML training:', error);
        res.status(500).json({ message: 'ML training failed.', error: error.message });
    }
};

// GET /api/v1/admin/ml/status — latest run metadata.
export const getMlStatus = async (req, res) => {
    try {
        const latest = await MlRunMetadata.findOne().sort({ createdAt: -1 }).lean();
        if (!latest) {
            return res.status(200).json({
                message: 'No ML runs yet.',
                data: { hasRun: false },
            });
        }
        res.status(200).json({
            message: 'Latest ML run.',
            data: {
                hasRun: true,
                algo: latest.algo,
                k: latest.k,
                iterations: latest.iterations,
                userCount: latest.userCount,
                courseCount: latest.courseCount,
                featureDim: latest.featureDim,
                clusterSizes: latest.clusterSizes,
                durationMs: latest.durationMs,
                ranAt: latest.createdAt,
            },
        });
    } catch (error) {
        console.error('Error fetching ML status:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};
