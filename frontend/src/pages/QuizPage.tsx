
import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CircleHelp,
  Clock3,
  RotateCcw,
  Trophy,
  Target,
  XCircle,
  ChevronRight,
  BookOpen,
} from 'lucide-react';

type Question = {
  id: number;
  skill: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  question: string;
  options: string[];
  answer: number;
  explanation: string;
};

type Quiz = {
  id: string;
  title: string;
  description: string;
  category: string;
  duration: number;
  questions: Question[];
};

const quizzes: Quiz[] = [
  {
    id: 'java',
    title: 'Java Fundamentals',
    description: 'Test your understanding of core Java concepts.',
    category: 'Programming',
    duration: 10,
    questions: [
      {
        id: 1,
        skill: 'OOP',
        difficulty: 'Beginner',
        question: 'Which concept allows a class to inherit properties from another class?',
        options: ['Encapsulation', 'Inheritance', 'Abstraction', 'Polymorphism'],
        answer: 1,
        explanation: 'Inheritance allows a child class to acquire properties and methods from a parent class.',
      },
      {
        id: 2,
        skill: 'Java',
        difficulty: 'Beginner',
        question: 'Which keyword is used to create an object in Java?',
        options: ['class', 'this', 'new', 'static'],
        answer: 2,
        explanation: 'The new keyword creates an object and allocates memory for it.',
      },
      {
        id: 3,
        skill: 'Collections',
        difficulty: 'Intermediate',
        question: 'Which Java collection does not allow duplicate elements?',
        options: ['ArrayList', 'LinkedList', 'HashSet', 'Vector'],
        answer: 2,
        explanation: 'A HashSet stores unique elements and does not permit duplicates.',
      },
      {
        id: 4,
        skill: 'Exception handling',
        difficulty: 'Intermediate',
        question: 'Which block is used to execute code whether an exception occurs or not?',
        options: ['try', 'catch', 'throw', 'finally'],
        answer: 3,
        explanation: 'The finally block normally executes after try and catch, whether an exception occurs or not.',
      },
      {
        id: 5,
        skill: 'OOP',
        difficulty: 'Advanced',
        question: 'What is method overriding?',
        options: [
          'Defining multiple methods with different parameters',
          'Redefining a parent class method in a child class',
          'Making a method private',
          'Calling a constructor from another constructor',
        ],
        answer: 1,
        explanation: 'Method overriding lets a subclass provide its own implementation of an inherited method.',
      },
    ],
  },
  {
    id: 'react',
    title: 'React Development',
    description: 'Evaluate your knowledge of React components and hooks.',
    category: 'Frontend',
    duration: 10,
    questions: [
      {
        id: 1,
        skill: 'Components',
        difficulty: 'Beginner',
        question: 'What is a reusable component in React?',
        options: [
          'A component that can be used in multiple parts of an application',
          'A component that can only be rendered once',
          'A component that stores database records',
          'A component that replaces CSS',
        ],
        answer: 0,
        explanation: 'Reusable components allow the same UI and behaviour to be used in different parts of an application.',
      },
      {
        id: 2,
        skill: 'Hooks',
        difficulty: 'Beginner',
        question: 'Which hook is used to manage state in a functional component?',
        options: ['useEffect', 'useState', 'useRef', 'useMemo'],
        answer: 1,
        explanation: 'useState adds state management to a functional component.',
      },
      {
        id: 3,
        skill: 'Props',
        difficulty: 'Intermediate',
        question: 'How does a parent component pass data to a child component?',
        options: ['Through props', 'Through CSS', 'Through DOM events only', 'Through HTML attributes only'],
        answer: 0,
        explanation: 'Props are used to pass data from parent components to child components.',
      },
      {
        id: 4,
        skill: 'Hooks',
        difficulty: 'Intermediate',
        question: 'When is useEffect commonly used?',
        options: [
          'To define CSS styles',
          'To handle side effects',
          'To create a new component',
          'To declare TypeScript types',
        ],
        answer: 1,
        explanation: 'useEffect handles side effects such as subscriptions, timers and synchronising with external systems.',
      },
      {
        id: 5,
        skill: 'Rendering',
        difficulty: 'Advanced',
        question: 'Why should list elements have a unique key?',
        options: [
          'To change their CSS automatically',
          'To help React identify items between renders',
          'To prevent components from receiving props',
          'To enable routing',
        ],
        answer: 1,
        explanation: 'Keys help React identify which list items changed, were added or were removed.',
      },
    ],
  },
  {
    id: 'sql',
    title: 'SQL Essentials',
    description: 'Check your database query and relational knowledge.',
    category: 'Database',
    duration: 8,
    questions: [
      {
        id: 1,
        skill: 'Queries',
        difficulty: 'Beginner',
        question: 'Which SQL command retrieves records from a table?',
        options: ['INSERT', 'UPDATE', 'SELECT', 'DELETE'],
        answer: 2,
        explanation: 'SELECT retrieves data from one or more database tables.',
      },
      {
        id: 2,
        skill: 'Filtering',
        difficulty: 'Beginner',
        question: 'Which clause filters rows based on a condition?',
        options: ['ORDER BY', 'WHERE', 'GROUP BY', 'JOIN'],
        answer: 1,
        explanation: 'WHERE filters rows based on the condition specified.',
      },
      {
        id: 3,
        skill: 'Aggregation',
        difficulty: 'Intermediate',
        question: 'Which clause filters grouped records?',
        options: ['WHERE', 'HAVING', 'DISTINCT', 'LIMIT'],
        answer: 1,
        explanation: 'HAVING filters groups after the GROUP BY operation.',
      },
      {
        id: 4,
        skill: 'Joins',
        difficulty: 'Intermediate',
        question: 'Which join returns all rows from the left table and matching rows from the right table?',
        options: ['INNER JOIN', 'CROSS JOIN', 'LEFT JOIN', 'SELF JOIN'],
        answer: 2,
        explanation: 'LEFT JOIN preserves all rows from the left table and returns matching right-table records.',
      },
      {
        id: 5,
        skill: 'Constraints',
        difficulty: 'Advanced',
        question: 'Which constraint uniquely identifies each row in a table?',
        options: ['FOREIGN KEY', 'CHECK', 'PRIMARY KEY', 'DEFAULT'],
        answer: 2,
        explanation: 'A PRIMARY KEY uniquely identifies every record in a table.',
      },
    ],
  },
];

export default function QuizPage() {
  const [selectedQuiz, setSelectedQuiz] = useState<Quiz | null>(null);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [completed, setCompleted] = useState(false);

  const question = selectedQuiz?.questions[currentQuestion];
  const totalQuestions = selectedQuiz?.questions.length || 0;
  const answeredCount = Object.keys(answers).length;
  const progress = totalQuestions
    ? ((currentQuestion + 1) / totalQuestions) * 100
    : 0;

  const score = selectedQuiz
    ? selectedQuiz.questions.reduce(
        (total, item, index) =>
          total + (answers[index] === item.answer ? 1 : 0),
        0
      )
    : 0;

  const percentage = totalQuestions
    ? Math.round((score / totalQuestions) * 100)
    : 0;

  const startQuiz = (quiz: Quiz) => {
    setSelectedQuiz(quiz);
    setCurrentQuestion(0);
    setAnswers({});
    setCompleted(false);
  };

  const selectAnswer = (index: number) => {
    setAnswers((previous) => ({
      ...previous,
      [currentQuestion]: index,
    }));
  };

  const resetQuiz = () => {
    setCurrentQuestion(0);
    setAnswers({});
    setCompleted(false);
  };

  const closeQuiz = () => {
    setSelectedQuiz(null);
    setCurrentQuestion(0);
    setAnswers({});
    setCompleted(false);
  };

  if (selectedQuiz && completed) {
    return (
      <div className="quiz-page">
        <div className="page-heading">
          <div>
            <div className="eyebrow">LEARNING / SKILL ASSESSMENT</div>
            <h1>Assessment results</h1>
            <p>Your performance summary for {selectedQuiz.title}.</p>
          </div>
        </div>

        <section className="quiz-result-hero">
          <div className="quiz-result-trophy">
            <Trophy size={30} />
          </div>
          <span className="eyebrow">ASSESSMENT COMPLETED</span>
          <h2>
            {percentage >= 80
              ? 'Excellent work!'
              : percentage >= 60
                ? 'Good progress!'
                : 'Keep practising!'}
          </h2>
          <p>
            You completed the {selectedQuiz.title} assessment. Review your
            answers to understand where you can improve.
          </p>

          <div className="quiz-result-score">
            <strong>{percentage}%</strong>
            <span>Overall score</span>
          </div>
        </section>

        <div className="quiz-result-stats">
          <div className="panel">
            <CheckCircle2 size={19} />
            <strong>{score}</strong>
            <span>Correct answers</span>
          </div>
          <div className="panel">
            <XCircle size={19} />
            <strong>{totalQuestions - score}</strong>
            <span>Incorrect answers</span>
          </div>
          <div className="panel">
            <CircleHelp size={19} />
            <strong>{totalQuestions}</strong>
            <span>Total questions</span>
          </div>
        </div>

        <section className="panel quiz-review-panel">
          <div className="quiz-section-heading">
            <div>
              <h3>Answer review</h3>
              <p>Check your answers and explanations.</p>
            </div>
            <span>{score}/{totalQuestions} correct</span>
          </div>

          {selectedQuiz.questions.map((item, index) => {
            const isCorrect = answers[index] === item.answer;

            return (
              <div className="quiz-review-item" key={item.id}>
                <div className="quiz-review-top">
                  <strong>Question {index + 1}</strong>
                  <span className={isCorrect ? 'correct' : 'incorrect'}>
                    {isCorrect ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                    {isCorrect ? 'Correct' : 'Incorrect'}
                  </span>
                </div>
                <p>{item.question}</p>
                <div className="quiz-review-answers">
                  <span>
                    Your answer: {answers[index] === undefined
                      ? 'Not answered'
                      : item.options[answers[index]]}
                  </span>
                  <span>Correct answer: {item.options[item.answer]}</span>
                </div>
                <div className="quiz-explanation">
                  <strong>Explanation</strong>
                  <p>{item.explanation}</p>
                </div>
              </div>
            );
          })}
        </section>

        <div className="quiz-result-actions">
          <button className="btn btn-dark" onClick={closeQuiz}>
            Back to assessments
          </button>
          <button className="btn btn-amber" onClick={resetQuiz}>
            <RotateCcw size={16} />
            Retake assessment
          </button>
        </div>
      </div>
    );
  }

  if (selectedQuiz && question) {
    return (
      <div className="quiz-page">
        <div className="quiz-taking-top">
          <button className="quiz-back-button" onClick={closeQuiz}>
            <ArrowLeft size={16} />
            All assessments
          </button>
          <span className="quiz-demo-badge">Sample assessment</span>
        </div>

        <div className="quiz-taking-layout">
          <main className="quiz-question-panel panel">
            <div className="quiz-taking-heading">
              <div>
                <span className="eyebrow">{selectedQuiz.category}</span>
                <h1>{selectedQuiz.title}</h1>
              </div>
              <div className="quiz-time-label">
                <Clock3 size={15} />
                {selectedQuiz.duration} min
              </div>
            </div>

            <div className="quiz-progress-heading">
              <span>Question {currentQuestion + 1} of {totalQuestions}</span>
              <strong>{Math.round(progress)}%</strong>
            </div>
            <div className="quiz-progress-track">
              <span style={{ width: `${progress}%` }} />
            </div>

            <div className="quiz-question-meta">
              <span>QUESTION {String(currentQuestion + 1).padStart(2, '0')}</span>
              <span className={`quiz-difficulty ${question.difficulty.toLowerCase()}`}>
                {question.difficulty}
              </span>
            </div>

            <h2 className="quiz-question-text">{question.question}</h2>
            <p className="quiz-question-hint">
              Select one answer from the options below.
            </p>

            <div className="quiz-options">
              {question.options.map((option, index) => {
                const selected = answers[currentQuestion] === index;

                return (
                  <button
                    key={option}
                    type="button"
                    className={`quiz-option ${selected ? 'selected' : ''}`}
                    onClick={() => selectAnswer(index)}
                  >
                    <span className="quiz-option-letter">
                      {String.fromCharCode(65 + index)}
                    </span>
                    <span>{option}</span>
                    {selected && <CheckCircle2 size={18} />}
                  </button>
                );
              })}
            </div>

            <div className="quiz-question-footer">
              <button
                className="quiz-previous-button"
                disabled={currentQuestion === 0}
                onClick={() => setCurrentQuestion((value) => value - 1)}
              >
                <ArrowLeft size={16} />
                Previous
              </button>

              {currentQuestion === totalQuestions - 1 ? (
                <button
                  className="btn btn-amber"
                  disabled={answeredCount !== totalQuestions}
                  onClick={() => setCompleted(true)}
                >
                  Submit assessment
                  <CheckCircle2 size={16} />
                </button>
              ) : (
                <button
                  className="btn btn-dark"
                  onClick={() => setCurrentQuestion((value) => value + 1)}
                >
                  Next question
                  <ArrowRight size={16} />
                </button>
              )}
            </div>
          </main>

          <aside className="quiz-question-sidebar panel">
            <span className="eyebrow">QUESTION OVERVIEW</span>
            <h3>Your progress</h3>
            <div className="quiz-question-count">
              <strong>{answeredCount}</strong>
              <span>of {totalQuestions} answered</span>
            </div>

            <div className="quiz-number-grid">
              {selectedQuiz.questions.map((item, index) => (
                <button
                  key={item.id}
                  className={[
                    currentQuestion === index ? 'current' : '',
                    answers[index] !== undefined ? 'answered' : '',
                  ].join(' ')}
                  onClick={() => setCurrentQuestion(index)}
                  aria-label={`Go to question ${index + 1}`}
                >
                  {index + 1}
                </button>
              ))}
            </div>

            <div className="quiz-sidebar-legend">
              <span><i className="current" /> Current</span>
              <span><i className="answered" /> Answered</span>
              <span><i /> Unanswered</span>
            </div>

            <div className="quiz-sidebar-tip">
              <BookOpen size={17} />
              <p>You can revisit any question before submitting your assessment.</p>
            </div>
          </aside>
        </div>
      </div>
    );
  }

  return (
    <div className="quiz-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">YOUR WORKSPACE / SKILL ASSESSMENT</div>
          <h1>Test your skills</h1>
          <p>
            Take short assessments to understand your current knowledge and
            identify areas to improve.
          </p>
        </div>
      </div>

      <section className="quiz-intro-banner">
        <div className="quiz-intro-copy">
          <span className="eyebrow">LEARN. PRACTISE. IMPROVE.</span>
          <h2>Turn your knowledge into measurable progress.</h2>
          <p>
            Choose a skill assessment, answer practical questions and review
            your performance with detailed explanations.
          </p>
        </div>
        <div className="quiz-intro-icon">
          <Target size={45} />
        </div>
      </section>

      <div className="quiz-library-heading">
        <div>
          <h2>Available assessments</h2>
          <p>Choose a topic to begin your assessment.</p>
        </div>
        <span>{quizzes.length} assessments</span>
      </div>

      <div className="quiz-card-grid">
        {quizzes.map((quiz) => (
          <article className="panel quiz-card" key={quiz.id}>
            <div className="quiz-card-top">
              <span className="quiz-card-icon">
                {quiz.id === 'java' ? <Code2Icon /> : quiz.id === 'react' ? <BookOpen size={22} /> : <Target size={22} />}
              </span>
              <span className="quiz-category">{quiz.category}</span>
            </div>

            <h3>{quiz.title}</h3>
            <p>{quiz.description}</p>

            <div className="quiz-card-meta">
              <span><CircleHelp size={14} /> {quiz.questions.length} questions</span>
              <span><Clock3 size={14} /> {quiz.duration} min</span>
            </div>

            <button
              className="btn btn-dark quiz-start-button"
              onClick={() => startQuiz(quiz)}
            >
              Start assessment
              <ArrowRight size={16} />
            </button>
          </article>
        ))}
      </div>

      <section className="quiz-guidelines panel">
        <div className="quiz-guideline-icon">
          <CircleHelp size={21} />
        </div>
        <div>
          <h3>Before you begin</h3>
          <p>
            Each assessment contains multiple-choice questions. Answer every
            question before submitting to receive your score and explanations.
          </p>
        </div>
        <ChevronRight size={18} />
      </section>
    </div>
  );
}

function Code2Icon() {
  return <span className="quiz-code-symbol">J</span>;
}
