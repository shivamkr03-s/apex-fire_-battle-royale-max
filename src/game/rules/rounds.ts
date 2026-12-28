
export function evaluateRoundOutcome(
  teamAAlive: number,
  teamBAlive: number,
  roundScoreA: number,
  roundScoreB: number,
  targetWins: number = 4,
): {
  roundEnded: boolean;
  roundWinner: 'A' | 'B' | null;
  nextScoreA: number;
  nextScoreB: number;
  matchWinner: 'A' | 'B' | null;
  cashRewardA: number;
  cashRewardB: number;
} {
  if (teamAAlive > 0 && teamBAlive > 0) {
    return {
      roundEnded: false,
      roundWinner: null,
      nextScoreA: roundScoreA,
      nextScoreB: roundScoreB,
      matchWinner: null,
      cashRewardA: 0,
      cashRewardB: 0,
    };
  }

  const roundWinner: 'A' | 'B' = teamBAlive <= 0 ? 'A' : 'B';
  const nextScoreA = roundWinner === 'A' ? roundScoreA + 1 : roundScoreA;
  const nextScoreB = roundWinner === 'B' ? roundScoreB + 1 : roundScoreB;
  const matchWinner: 'A' | 'B' | null =
    nextScoreA >= targetWins ? 'A' : nextScoreB >= targetWins ? 'B' : null;

  const roundNum = nextScoreA + nextScoreB;
  const winCash = Math.min(9999, 1800 + roundNum * 450);
  const loseCash = Math.min(9999, 1300 + roundNum * 350);

  return {
    roundEnded: true,
    roundWinner,
    nextScoreA,
    nextScoreB,
    matchWinner,
    cashRewardA: roundWinner === 'A' ? winCash : loseCash,
    cashRewardB: roundWinner === 'B' ? winCash : loseCash,
  };
}
