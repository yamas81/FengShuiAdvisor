export type Bindings = {
  DB: D1Database;
  VECTORIZE: VectorizeIndex;
  AI: Ai;
  /** 风水第1期 floor plans (owner 2027-01-01: 「store floor plans in R2」); private per user, served only through the worker. */
  FLOORPLANS?: R2Bucket;
};
