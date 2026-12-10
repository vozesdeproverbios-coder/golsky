import production, { GolskyControl as Control } from "../worker.js";

export class GolskyControl extends Control {
  constructor(ctx, env) {
    super(ctx, env, (url, options) => env.HOMOLOGACAO_EGRESS.fetch(url, {
      method: "GET",
      signal: options?.signal,
    }));
  }
}

export default production;
