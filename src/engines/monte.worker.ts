import { monte, type Trial } from './monte'
self.onmessage = ({ data }: { data: { model: Trial; volatility: number } }) => {
  try {
    self.postMessage(monte(data.model, data.volatility))
  } catch (e) {
    self.postMessage(e instanceof Error ? e.message : 'Błąd obliczeń')
  }
}
