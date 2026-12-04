type DismissModal = () => void

const stack: DismissModal[] = []

export function pushModal(dismiss: DismissModal): () => void {
  stack.push(dismiss)
  return () => {
    const index = stack.indexOf(dismiss)
    if (index >= 0) stack.splice(index, 1)
  }
}

export function dismissTopModal(): boolean {
  const top = stack.pop()
  if (!top) return false
  top()
  return true
}
