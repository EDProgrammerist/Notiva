import { useRef, useState, type FormEvent } from 'react'
import { Icon } from './icon'

const practiceQuestions = [
  {
    prompt: 'Which part of the cell makes most of its ATP?',
    options: ['Nucleus', 'Mitochondria', 'Cell membrane'],
    answer: 'Mitochondria',
    explanation: 'Mitochondria convert energy from nutrients into ATP through cellular respiration.',
    excerpt: 'Mitochondria produce most of the ATP a cell uses for energy.',
    type: 'Multiple choice',
  },
  {
    prompt: 'The cell membrane controls what enters and leaves the cell.',
    options: ['True', 'False'],
    answer: 'True',
    explanation: 'The cell membrane is selectively permeable. It lets certain substances pass while restricting others.',
    excerpt: 'The cell membrane regulates which substances move in and out.',
    type: 'True or false',
  },
]

export function StudyPreview() {
  const [questionIndex, setQuestionIndex] = useState(0)
  const [selected, setSelected] = useState('')
  const [checked, setChecked] = useState(false)
  const [score, setScore] = useState(0)
  const [complete, setComplete] = useState(false)
  const previewTop = useRef<HTMLHeadingElement>(null)

  const question = practiceQuestions[questionIndex]
  const isCorrect = selected === question.answer
  const lastQuestion = questionIndex === practiceQuestions.length - 1

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!checked) {
      if (!selected) return
      setChecked(true)
      if (isCorrect) setScore((current) => current + 1)
      return
    }

    previewTop.current?.focus()
    if (lastQuestion) {
      setComplete(true)
      return
    }

    setQuestionIndex((current) => current + 1)
    setSelected('')
    setChecked(false)
  }

  function restart() {
    setQuestionIndex(0)
    setSelected('')
    setChecked(false)
    setScore(0)
    setComplete(false)
    previewTop.current?.focus()
  }

  return (
    <div className="quiz-preview">
      <header className="preview-header">
        <span className="preview-emblem"><Icon name="quiz" /></span>
        <h3 ref={previewTop} tabIndex={-1}>Cell biology</h3>
        <span className="preview-tag">Sample quiz</span>
      </header>
      {complete ? (
        <div className="preview-body preview-complete">
          <p className="preview-score" aria-live="polite"><strong className="font-display">{score} / {practiceQuestions.length}</strong> correct</p>
          <button className="button button-dark" type="button" onClick={restart}>Try the sample again <Icon name="arrow" /></button>
        </div>
      ) : (
        <form className="preview-body" onSubmit={submit}>
          <div className="preview-meta"><span className="tabular-nums">Question {questionIndex + 1} of {practiceQuestions.length}</span><span>{question.type}</span></div>
          <fieldset disabled={checked}>
            <legend>{question.prompt}</legend>
            <div className="preview-options">
              {question.options.map((option) => {
                const feedback = checked && option === question.answer ? 'correct' : checked && option === selected ? 'incorrect' : undefined

                return (
                  <label className="preview-option" data-feedback={feedback} key={option}>
                    <input type="radio" name="sample-answer" value={option} checked={selected === option} onChange={() => setSelected(option)} />
                    <span>{option}</span>
                    {feedback && <Icon name={feedback === 'correct' ? 'check' : 'close'} />}
                  </label>
                )
              })}
            </div>
          </fieldset>
          <div className="preview-feedback" aria-live="polite" aria-atomic="true">
            {checked && (
              <div className="preview-explanation">
                <p><strong>{isCorrect ? 'Correct.' : 'The answer is ' + question.answer + '.'}</strong> {question.explanation}</p>
                <blockquote>{question.excerpt}</blockquote>
              </div>
            )}
          </div>
          <button className="button button-dark" type="submit" disabled={!selected}>
            {checked ? (lastQuestion ? 'See score' : 'Next question') : 'Check answer'} <Icon name="arrow" />
          </button>
        </form>
      )}
    </div>
  )
}
