import mongoose from 'mongoose';

const mlRunMetadataSchema = new mongoose.Schema({
    algo: { type: String, default: 'kmeans' },
    k: Number,
    iterations: Number,
    userCount: Number,
    courseCount: Number,
    featureDim: Number,
    clusterSizes: [Number],
    normParams: {
        mins: [Number],
        maxs: [Number],
    },
    domainVocab: [String],
    typeVocab: [String],
    durationMs: Number,
}, {
    timestamps: true,
});

const MlRunMetadata = mongoose.model('MlRunMetadata', mlRunMetadataSchema);

export default MlRunMetadata;
