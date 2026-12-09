/** Plain-English explanations shown next to the numbers. */
export const HINTS = {
  net: 'Net P&L: the total money you made or lost after commission and swap.',
  trades: 'How many trades are counted.',
  winRate: 'Win %: out of your trades that won or lost, the share that won. Breakeven trades are left out.',
  profitFactor: 'Profit factor: money won ÷ money lost. 2.0 means you made $2 for every $1 you lost. Above 1 = profitable, above 1.5 is good, above 2 is great.',
  avgWin: 'Average win: how much a winning trade makes on average.',
  avgLoss: 'Average loss: how much a losing trade costs on average.',
  winLoss: 'Avg win ÷ avg loss: how big your wins are compared with your losses. 2.0 means a typical win is twice a typical loss.',
  expectancy: 'Expectancy: what you make (or lose) on an average trade. Positive means your trading has an edge.',
  dayWin: 'Day win %: the share of your trading days that finished green.',
  drawdown: 'Max drawdown: the biggest drop from a high point in your P&L to a later low point.',
  r: 'R-multiple: profit or loss measured in units of your stop-loss distance. +2R = you made twice what you risked; -1R = you lost exactly what you risked.',
  streak: 'Streak: how many days / trades in a row ended green (winning) or red (losing).',
  score: 'Flow score: a 0–100 summary of win %, profit factor, win/loss size and how many days are green. Higher is better.',
  balance: 'Starting balances (from Settings) plus your net P&L.',
}
