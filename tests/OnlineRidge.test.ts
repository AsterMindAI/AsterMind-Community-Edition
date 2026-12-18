import { describe, it, expect } from 'vitest';
import { OnlineRidge } from '../src/pro/math/online-ridge';
import { Matrix } from '../src/core/Matrix';

// Deterministic PRNG so the test is reproducible
function lcg(seed: number) {
    let s = seed >>> 0;
    return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32) * 2 - 1;
}

function makeData(n: number, p: number, m: number, seed = 7) {
    const rnd = lcg(seed);
    const X: number[][] = [];
    const Y: number[][] = [];
    const W = Array.from({ length: p }, () => Array.from({ length: m }, () => rnd()));
    for (let i = 0; i < n; i++) {
        const x = Array.from({ length: p }, () => rnd());
        const y = Array.from({ length: m }, (_, c) =>
            x.reduce((s, xi, j) => s + xi * W[j][c], 0) + 0.1 * rnd());
        X.push(x); Y.push(y);
    }
    return { X, Y };
}

// Exact ridge: (XᵀX + λI)⁻¹ XᵀY
function exactRidge(X: number[][], Y: number[][], lambda: number): number[][] {
    const Xt = Matrix.transpose(X);
    const A = Matrix.multiply(Xt, X);
    for (let i = 0; i < A.length; i++) A[i][i] += lambda;
    return Matrix.solveCholesky(A, Matrix.multiply(Xt, Y), 0);
}

function fit(X: number[][], Y: number[][], lambda: number, order: number[]) {
    const p = X[0].length, m = Y[0].length;
    const r = new OnlineRidge(p, m, lambda);
    for (const i of order) r.update(Float64Array.from(X[i]), Float64Array.from(Y[i]));
    return r;
}

describe('OnlineRidge', () => {
    const { X, Y } = makeData(80, 6, 2);
    const fwd = X.map((_, i) => i);
    const rev = [...fwd].reverse();

    for (const lambda of [0.01, 1, 100]) {
        it(`matches exact ridge regression (λ=${lambda})`, () => {
            const B = exactRidge(X, Y, lambda);
            const r = fit(X, Y, lambda, fwd);
            for (let i = 0; i < 6; i++)
                for (let c = 0; c < 2; c++)
                    expect(r.Beta[i * 2 + c]).toBeCloseTo(B[i][c], 8);
        });

        it(`is independent of sample order (λ=${lambda})`, () => {
            const a = fit(X, Y, lambda, fwd);
            const b = fit(X, Y, lambda, rev);
            for (let k = 0; k < a.Beta.length; k++)
                expect(a.Beta[k]).toBeCloseTo(b.Beta[k], 8);
        });
    }
});
