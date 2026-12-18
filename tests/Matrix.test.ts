import { describe, it, expect } from 'vitest';
import { Matrix } from '../src/core/Matrix';

describe('Matrix', () => {
    it('multiply() computes correct matrix product', () => {
        const A = [
            [1, 2],
            [3, 4]
        ];
        const B = [
            [5, 6],
            [7, 8]
        ];
        const result = Matrix.multiply(A, B);
        expect(result).toEqual([
            [19, 22],
            [43, 50]
        ]);
    });

    it('transpose() returns the transposed matrix', () => {
        const A = [
            [1, 2, 3],
            [4, 5, 6]
        ];
        const result = Matrix.transpose(A);
        expect(result).toEqual([
            [1, 4],
            [2, 5],
            [3, 6]
        ]);
    });

    it('identity() returns an identity matrix of correct size', () => {
        const I = Matrix.identity(3);
        expect(I).toEqual([
            [1, 0, 0],
            [0, 1, 0],
            [0, 0, 1]
        ]);
    });

    it('addRegularization() correctly adds lambda to diagonal', () => {
        const A = [
            [1, 2],
            [3, 4]
        ];
        const result = Matrix.addRegularization(A, 0.1);
        expect(result).toEqual([
            [1.1, 2],
            [3, 4.1]
        ]);
    });

    it('inverse() correctly inverts a simple matrix', () => {
        const A = [
            [4, 7],
            [2, 6]
        ];
        const inv = Matrix.inverse(A);

        const expected = [
            [0.6, -0.7],
            [-0.2, 0.4]
        ];

        for (let i = 0; i < expected.length; i++) {
            for (let j = 0; j < expected[i].length; j++) {
                expect(inv[i][j]).toBeCloseTo(expected[i][j]);
            }
        }
    });

    it('inverse() throws on singular matrix', () => {
        const singular = [
            [1, 2],
            [2, 4]
        ];
        expect(() => Matrix.inverse(singular)).toThrow(/singular/i);
    });

    it('multiply() handles identity matrix correctly', () => {
        const A = [
            [5, 6],
            [7, 8]
        ];
        const I = Matrix.identity(2);
        expect(Matrix.multiply(A, I)).toEqual(A);
        expect(Matrix.multiply(I, A)).toEqual(A);
    });
});

describe('Matrix.eigSym / invSqrtSym', () => {
    // RBF kernel on n points: unit diagonal (equal diagonal entries), like a
    // Nyström landmark matrix.
    function rbf(n: number, gamma = 0.05): number[][] {
        const pts = Array.from({ length: n }, (_, i) => [Math.cos(i * 1.3) * i * 0.2, Math.sin(i * 0.7) * i * 0.2]);
        return pts.map(a => pts.map(b => Math.exp(-gamma * ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2))));
    }

    for (const n of [5, 60]) {
        it(`reconstructs A = V diag(λ) Vᵀ for a ${n}x${n} RBF kernel`, () => {
            const A = rbf(n);
            const { values, vectors: V } = Matrix.eigSym(A);
            // Not all eigenvalues collapse to the diagonal
            expect(Math.max(...values) - Math.min(...values)).toBeGreaterThan(0.5);
            const D = Matrix.zeros(n, n);
            for (let i = 0; i < n; i++) D[i][i] = values[i];
            const R = Matrix.multiply(Matrix.multiply(V, D), Matrix.transpose(V));
            let err = 0;
            for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) err = Math.max(err, Math.abs(R[i][j] - A[i][j]));
            expect(err).toBeLessThan(1e-9);
        });
    }

    it('handles a 2x2 matrix with equal diagonal entries', () => {
        const { values } = Matrix.eigSym([[1, 0.5], [0.5, 1]]);
        expect(values[0]).toBeCloseTo(0.5, 12);
        expect(values[1]).toBeCloseTo(1.5, 12);
    });

    it('invSqrtSym(A) satisfies S·A·S = I for a 30x30 RBF kernel + jitter', () => {
        const n = 30;
        const A = rbf(n, 0.5);
        for (let i = 0; i < n; i++) A[i][i] += 1e-2;
        const S = Matrix.invSqrtSym(A);
        const I = Matrix.multiply(Matrix.multiply(S, A), S);
        let err = 0;
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) err = Math.max(err, Math.abs(I[i][j] - (i === j ? 1 : 0)));
        expect(err).toBeLessThan(1e-6);
    });
});
