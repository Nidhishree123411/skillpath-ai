
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  CircleHelp,
  Lightbulb,
  MessageCircle,
  RotateCcw,
  Trophy
} from 'lucide-react'
import { api } from '../services/api'

const interviewData = {
  'Data Analyst': {
    technical: [
      {
        question: 'What is data analysis?',
        answer: 'Data analysis is the process of collecting, cleaning, organizing and examining data to find useful information and support decisions.'
      },
      {
        question: 'What is the difference between SQL and Excel?',
        answer: 'Excel is a spreadsheet tool used for calculations, charts and data analysis. SQL is a language used to retrieve and manage data stored in databases.'
      },
      {
        question: 'What is a primary key in SQL?',
        answer: 'A primary key is a column or combination of columns that uniquely identifies each record in a database table.'
      },
      {
        question: 'What is data visualization?',
        answer: 'Data visualization means presenting data through charts, graphs and dashboards so that patterns and trends are easier to understand.'
      },
      {
        question: 'What is the use of Python in data analysis?',
        answer: 'Python helps analysts clean, process, analyze and visualize data using libraries such as Pandas, NumPy and Matplotlib.'
      }
    ],
    mcq: [
      {
        question: 'Which Python library is mainly used for data manipulation?',
        options: ['Pandas', 'Flask', 'React', 'Bootstrap'],
        answer: 'Pandas'
      },
      {
        question: 'Which SQL command is used to retrieve data?',
        options: ['INSERT', 'UPDATE', 'SELECT', 'DELETE'],
        answer: 'SELECT'
      },
      {
        question: 'Which chart is commonly used to compare categories?',
        options: ['Bar chart', 'Scatter plot', 'Map only', 'Text box'],
        answer: 'Bar chart'
      }
    ]
  },

  'Web Developer': {
    technical: [
      {
        question: 'What is HTML?',
        answer: 'HTML stands for HyperText Markup Language. It is used to create the structure and content of web pages.'
      },
      {
        question: 'What is CSS?',
        answer: 'CSS stands for Cascading Style Sheets. It is used to style web pages, including colours, layouts, fonts and spacing.'
      },
      {
        question: 'What is JavaScript?',
        answer: 'JavaScript is a programming language used to make web pages interactive and dynamic.'
      },
      {
        question: 'What is React?',
        answer: 'React is a JavaScript library used to build user interfaces using reusable components.'
      },
      {
        question: 'What is the difference between frontend and backend?',
        answer: 'Frontend is the part of a website users see and interact with. Backend handles server logic, databases and application processing.'
      }
    ],
    mcq: [
      {
        question: 'Which language is used to structure a web page?',
        options: ['HTML', 'Python', 'SQL', 'Java'],
        answer: 'HTML'
      },
      {
        question: 'Which CSS property changes text colour?',
        options: ['background', 'font-size', 'color', 'display'],
        answer: 'color'
      },
      {
        question: 'React is mainly used for building what?',
        options: ['Databases', 'User interfaces', 'Operating systems', 'Networks'],
        answer: 'User interfaces'
      }
    ]
  },

  'Python Developer': {
    technical: [
      {
        question: 'What is Python?',
        answer: 'Python is a high-level, interpreted programming language known for its simple syntax and wide range of applications.'
      },
      {
        question: 'What is a function in Python?',
        answer: 'A function is a reusable block of code that performs a specific task. It is defined using the def keyword.'
      },
      {
        question: 'What is a list in Python?',
        answer: 'A list is an ordered and changeable collection that can store multiple values.'
      },
      {
        question: 'What is the difference between a list and a tuple?',
        answer: 'A list is mutable, meaning it can be changed. A tuple is immutable, meaning it cannot be changed after creation.'
      },
      {
        question: 'What is exception handling?',
        answer: 'Exception handling manages runtime errors using keywords such as try, except and finally.'
      }
    ],
    mcq: [
      {
        question: 'Which keyword is used to define a function in Python?',
        options: ['function', 'def', 'fun', 'define'],
        answer: 'def'
      },
      {
        question: 'Which collection is immutable?',
        options: ['List', 'Dictionary', 'Tuple', 'Set'],
        answer: 'Tuple'
      },
      {
        question: 'Which symbol is used for comments in Python?',
        options: ['//', '#', '/*', '<!--'],
        answer: '#'
      }
    ]
  },

  'Cyber Security Analyst': {
    technical: [
      {
        question: 'What is cyber security?',
        answer: 'Cyber security is the practice of protecting computers, networks, applications and data from digital attacks.'
      },
      {
        question: 'What is phishing?',
        answer: 'Phishing is a cyber attack in which attackers use fake emails or websites to trick people into sharing sensitive information.'
      },
      {
        question: 'What is a firewall?',
        answer: 'A firewall monitors and controls incoming and outgoing network traffic based on security rules.'
      },
      {
        question: 'What is malware?',
        answer: 'Malware is malicious software designed to damage systems, steal information or gain unauthorized access.'
      },
      {
        question: 'What is two-factor authentication?',
        answer: 'Two-factor authentication adds an extra security step by requiring two different forms of verification to access an account.'
      }
    ],
    mcq: [
      {
        question: 'What is phishing mainly used for?',
        options: [
          'Improving performance',
          'Stealing sensitive information',
          'Creating backups',
          'Updating software'
        ],
        answer: 'Stealing sensitive information'
      },
      {
        question: 'Which system filters network traffic?',
        options: ['Firewall', 'Compiler', 'Browser', 'Spreadsheet'],
        answer: 'Firewall'
      },
      {
        question: 'What does malware mean?',
        options: [
          'Useful software',
          'Malicious software',
          'Operating system',
          'Network cable'
        ],
        answer: 'Malicious software'
      }
    ]
  },

  'UI/UX Designer': {
    technical: [
      {
        question: 'What is UI design?',
        answer: 'UI design focuses on the visual elements of a digital product, such as buttons, colours, typography and layouts.'
      },
      {
        question: 'What is UX design?',
        answer: 'UX design focuses on improving the overall experience a user has while interacting with a product.'
      },
      {
        question: 'What is wireframing?',
        answer: 'Wireframing is the process of creating a basic layout of a website or application before designing its final appearance.'
      },
      {
        question: 'What is a prototype?',
        answer: 'A prototype is an interactive model of a product used to test its design and user experience before development.'
      },
      {
        question: 'What is the purpose of user research?',
        answer: 'User research helps designers understand user needs, problems and behaviour so they can create better products.'
      }
    ],
    mcq: [
      {
        question: 'Which tool is commonly used for UI/UX design?',
        options: ['Figma', 'MySQL', 'Flask', 'NumPy'],
        answer: 'Figma'
      },
      {
        question: 'What does UX stand for?',
        options: [
          'User Experience',
          'Universal Extension',
          'User Execution',
          'Unique Example'
        ],
        answer: 'User Experience'
      },
      {
        question: 'What is a wireframe?',
        options: [
          'A database',
          'A basic screen layout',
          'A programming language',
          'A server'
        ],
        answer: 'A basic screen layout'
      }
    ]
  }
}

const hrQuestions = [
  {
    question: 'Tell me about yourself.',
    answer: 'I am an MCA student with an interest in technology and software development. I have learned programming and worked on academic projects. I am eager to improve my skills and gain practical experience.'
  },
  {
    question: 'What are your strengths?',
    answer: 'My strengths are problem-solving, willingness to learn, adaptability and teamwork. I try to complete tasks responsibly and improve through feedback.'
  },
  {
    question: 'Why should we hire you?',
    answer: 'I am a quick learner with a strong interest in this field. I am ready to apply my knowledge, learn new technologies and contribute positively to the team.'
  },
  {
    question: 'Where do you see yourself in five years?',
    answer: 'I see myself as a skilled professional with strong technical knowledge, practical experience and the ability to take responsibility for projects.'
  },
  {
    question: 'How do you handle challenges?',
    answer: 'I first understand the problem, divide it into smaller tasks, explore possible solutions and test the best approach. I also ask for guidance when needed.'
  }
]

export default function InterviewPreparation() {
  const { userCareerId } = useParams()

  const [careerName, setCareerName] = useState('')
  const [activeTab, setActiveTab] = useState('technical')
  const [revealed, setRevealed] = useState({})
  const [currentQuestion, setCurrentQuestion] = useState(0)
  const [answers, setAnswers] = useState({})
  const [submitted, setSubmitted] = useState(false)

  useEffect(() => {
    async function loadCareer() {
      try {
        const data = await api('/dashboard')
        const career = (data.careers || []).find(
          item => String(item.user_career_id) === String(userCareerId)
        )

        if (career) {
          setCareerName(career.career_name)
        }
      } catch (error) {
        console.error('Unable to load career:', error)
      }
    }

    loadCareer()
  }, [userCareerId])

  const selectedCareer = interviewData[careerName] || {
    technical: interviewData['Data Analyst'].technical,
    mcq: interviewData['Data Analyst'].mcq
  }

  const questions =
    activeTab === 'technical'
      ? selectedCareer.technical
      : hrQuestions

  const practiceQuestions = selectedCareer.mcq

  const score = practiceQuestions.filter(
    (question, index) => answers[index] === question.answer
  ).length

  function startPractice() {
    setActiveTab('practice')
    setAnswers({})
    setSubmitted(false)
    setCurrentQuestion(0)
  }

  function resetPractice() {
    setAnswers({})
    setSubmitted(false)
    setCurrentQuestion(0)
  }

  return (
    <div className="container py-5">
      <Link to="/dashboard" className="btn btn-outline-secondary mb-4">
        <ArrowLeft size={17} className="me-2" />
        Back to Dashboard
      </Link>

      <div className="rounded-4 p-4 p-md-5 mb-4 text-white"
        style={{
          background: 'linear-gradient(120deg, #4f46e5, #9333ea)',
          boxShadow: '0 12px 35px rgba(79,70,229,0.18)'
        }}
      >
        <div className="d-flex align-items-center gap-2 mb-3">
          <MessageCircle size={27} />
          <span className="fw-semibold">CAREER LAUNCHPAD</span>
        </div>

        <h1 className="fw-bold mb-2">Interview Preparation</h1>
        <p className="mb-2 opacity-75">
          Prepare for your next interview with technical questions,
          HR questions and a practice test.
        </p>
        <span className="badge bg-light text-dark mt-2">
          {careerName || 'Loading career...'}
        </span>
      </div>

      <div className="row g-3 mb-4">
        <div className="col-md-4">
          <div className="card border-0 shadow-sm rounded-4 h-100">
            <div className="card-body">
              <BookOpen className="text-primary mb-2" size={27} />
              <h5 className="fw-bold">Technical Questions</h5>
              <p className="text-secondary mb-0">
                Learn important questions related to your career.
              </p>
            </div>
          </div>
        </div>

        <div className="col-md-4">
          <div className="card border-0 shadow-sm rounded-4 h-100">
            <div className="card-body">
              <Lightbulb className="text-warning mb-2" size={27} />
              <h5 className="fw-bold">HR Questions</h5>
              <p className="text-secondary mb-0">
                Prepare for common personal and HR interview questions.
              </p>
            </div>
          </div>
        </div>

        <div className="col-md-4">
          <div className="card border-0 shadow-sm rounded-4 h-100">
            <div className="card-body">
              <Trophy className="text-success mb-2" size={27} />
              <h5 className="fw-bold">Practice Test</h5>
              <p className="text-secondary mb-0">
                Test your knowledge and view your score.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="d-flex flex-wrap gap-2 mb-4">
        <button
          className={`btn ${activeTab === 'technical' ? 'btn-primary' : 'btn-outline-primary'}`}
          onClick={() => setActiveTab('technical')}
        >
          Technical Questions
        </button>

        <button
          className={`btn ${activeTab === 'hr' ? 'btn-primary' : 'btn-outline-primary'}`}
          onClick={() => setActiveTab('hr')}
        >
          HR Questions
        </button>

        <button
          className={`btn ${activeTab === 'practice' ? 'btn-primary' : 'btn-outline-primary'}`}
          onClick={startPractice}
        >
          Practice Test
        </button>
      </div>

      {(activeTab === 'technical' || activeTab === 'hr') && (
        <div>
          <h4 className="fw-bold mb-3">
            {activeTab === 'technical'
              ? 'Technical Interview Questions'
              : 'HR Interview Questions'}
          </h4>

          {questions.map((item, index) => (
            <div className="card border-0 shadow-sm rounded-4 mb-3" key={index}>
              <div className="card-body p-4">
                <div className="d-flex gap-3">
                  <CircleHelp className="text-primary flex-shrink-0" size={23} />
                  <div className="flex-grow-1">
                    <h6 className="fw-bold">
                      {index + 1}. {item.question}
                    </h6>

                    <button
                      className="btn btn-sm btn-outline-primary mt-2"
                      onClick={() =>
                        setRevealed(previous => ({
                          ...previous,
                          [`${activeTab}-${index}`]:
                            !previous[`${activeTab}-${index}`]
                        }))
                      }
                    >
                      {revealed[`${activeTab}-${index}`]
                        ? 'Hide Answer'
                        : 'Show Sample Answer'}
                    </button>

                    {revealed[`${activeTab}-${index}`] && (
                      <div className="bg-light rounded-3 p-3 mt-3">
                        <p className="mb-0">{item.answer}</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'practice' && (
        <div className="card border-0 shadow-sm rounded-4">
          <div className="card-body p-4 p-md-5">
            {!submitted ? (
              <>
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h4 className="fw-bold mb-0">Practice Test</h4>
                  <span className="badge bg-primary">
                    {currentQuestion + 1} / {practiceQuestions.length}
                  </span>
                </div>

                <div className="progress mb-4" style={{ height: 8 }}>
                  <div
                    className="progress-bar"
                    style={{
                      width: `${((currentQuestion + 1) / practiceQuestions.length) * 100}%`
                    }}
                  />
                </div>

                <h5 className="fw-semibold mb-4">
                  {practiceQuestions[currentQuestion].question}
                </h5>

                {practiceQuestions[currentQuestion].options.map(option => (
                  <button
                    key={option}
                    className={`btn w-100 text-start mb-2 p-3 ${
                      answers[currentQuestion] === option
                        ? 'btn-primary'
                        : 'btn-outline-secondary'
                    }`}
                    onClick={() =>
                      setAnswers(previous => ({
                        ...previous,
                        [currentQuestion]: option
                      }))
                    }
                  >
                    {option}
                  </button>
                ))}

                <div className="d-flex justify-content-between mt-4">
                  <button
                    className="btn btn-outline-secondary"
                    disabled={currentQuestion === 0}
                    onClick={() => setCurrentQuestion(value => value - 1)}
                  >
                    Previous
                  </button>

                  {currentQuestion < practiceQuestions.length - 1 ? (
                    <button
                      className="btn btn-primary"
                      disabled={answers[currentQuestion] === undefined}
                      onClick={() => setCurrentQuestion(value => value + 1)}
                    >
                      Next Question
                    </button>
                  ) : (
                    <button
                      className="btn btn-success"
                      disabled={Object.keys(answers).length !== practiceQuestions.length}
                      onClick={() => setSubmitted(true)}
                    >
                      Submit Test
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div className="text-center py-4">
                <Trophy size={55} className="text-warning mb-3" />
                <h3 className="fw-bold">Your Practice Result</h3>

                <h1 className="display-4 fw-bold text-primary my-3">
                  {score} / {practiceQuestions.length}
                </h1>

                <p className="text-secondary">
                  You scored {Math.round((score / practiceQuestions.length) * 100)}%.
                </p>

                <h5 className="fw-semibold mb-4">
                  {score === practiceQuestions.length
                    ? 'Excellent work!'
                    : score >= 2
                      ? 'Good effort! Keep practising.'
                      : 'Keep learning and try again.'}
                </h5>

                {practiceQuestions.map((question, index) => (
                  <div className="text-start bg-light rounded-3 p-3 mb-2" key={index}>
                    <p className="fw-semibold mb-1">
                      {index + 1}. {question.question}
                    </p>
                    <p className="mb-1">
                      Your answer: {answers[index]}
                    </p>
                    <p className="mb-0">
                      Correct answer: <strong>{question.answer}</strong>
                      {answers[index] === question.answer ? (
                        <CheckCircle2 className="text-success ms-2" size={17} />
                      ) : null}
                    </p>
                  </div>
                ))}

                <button
                  className="btn btn-primary mt-4"
                  onClick={resetPractice}
                >
                  <RotateCcw size={17} className="me-2" />
                  Try Again
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
