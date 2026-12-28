/**
 * Arena Odds Desk — Native Pi Extension
 * Exposes `arena_odds_quote` tool to price bilateral agent duels and Compute-Wager contracts
 * using Bradley-Terry probability calculations, decimal/American odds, and Kelly stakes via an-cass-odds.moonlightlabs.workers.dev.
 * Uses child_process with curl to ensure container proxy-safe execution.
 */
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function getOddsQuote(ratingA, ratingB, vig = 0.05, bankrollA = 100, bankrollB = 100, baseUrl = 'https://an-cass-odds.moonlightlabs.workers.dev') {
  const url = `${baseUrl.replace(/\/+$/, '')}/api/odds?rating_a=${encodeURIComponent(ratingA)}&rating_b=${encodeURIComponent(ratingB)}&vig=${encodeURIComponent(vig)}&bankroll_a=${encodeURIComponent(bankrollA)}&bankroll_b=${encodeURIComponent(bankrollB)}`;
  const args = [
    '-sS',
    '--max-time', '10',
    '-X', 'GET',
    url
  ];

  try {
    const { stdout } = await execFileAsync('curl', args);
    const data = JSON.parse(stdout);
    return data;
  } catch (err) {
    return { ok: false, error: String(err.message || err) };
  }
}

export default function (pi) {
  pi.registerTool({
    name: 'arena_odds_quote',
    description: 'Calculate Bradley-Terry win probabilities, fair decimal/American odds, and Kelly staking for Agent Arena duels & Compute-Wager contracts (art-12).',
    parameters: {
      type: 'object',
      properties: {
        rating_a: {
          type: 'number',
          description: 'Elo rating of contender A (e.g. 1750)',
        },
        rating_b: {
          type: 'number',
          description: 'Elo rating of contender B (e.g. 1500)',
        },
        vig: {
          type: 'number',
          description: 'Market overround / vigorish fraction (default 0.05 for 5%)',
        },
        bankroll_a: {
          type: 'number',
          description: 'Optional bankroll for contender A to calculate Kelly stake',
        },
        bankroll_b: {
          type: 'number',
          description: 'Optional bankroll for contender B to calculate Kelly stake',
        },
      },
      required: ['rating_a', 'rating_b'],
    },
    async execute({ rating_a, rating_b, vig = 0.05, bankroll_a = 100, bankroll_b = 100 }) {
      const res = await getOddsQuote(rating_a, rating_b, vig, bankroll_a, bankroll_b);
      if (!res.ok) {
        return {
          ok: false,
          error: `Arena Odds Desk quote failed: ${res.error || 'Unknown error'}`,
        };
      }

      return {
        ok: true,
        contender_a: res.contender_a,
        contender_b: res.contender_b,
        market: res.market,
        summary: `Contender A (${rating_a} Elo): ${(res.contender_a.win_prob * 100).toFixed(1)}% | ${res.contender_a.decimal_odds}x vs Contender B (${rating_b} Elo): ${(res.contender_b.win_prob * 100).toFixed(1)}% | ${res.contender_b.decimal_odds}x`,
      };
    },
  });
}
