
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Lightbulb,
  Code2,
  CheckCircle2,
  Target,
  Rocket,
  BookOpen
} from 'lucide-react'
import { api } from '../services/api'

const projectData = {
  'Data Analyst': [
    {
      title: 'Student Performance Analysis',
      level: 'Beginner',
      description: 'Analyze student marks, attendance and academic performance to identify patterns and improvement areas.',
      technologies: ['Excel', 'SQL', 'Python', 'Pandas', 'Power BI'],
      objectives: [
        'Understand student academic performance.',
        'Identify students who need improvement.',
        'Compare subject-wise and semester-wise results.'
      ],
      steps: [
        'Collect student marks and attendance data.',
        'Clean missing and duplicate records.',
        'Use Excel or Python to analyze the data.',
        'Write SQL queries to retrieve useful information.',
        'Create charts and a Power BI dashboard.',
        'Prepare a final report with your findings.'
      ],
      output: 'An interactive dashboard showing student performance, attendance and academic trends.'
    },
    {
      title: 'Online Shopping Sales Analysis',
      level: 'Intermediate',
      description: 'Study online shopping sales data to understand revenue, popular products and customer purchasing patterns.',
      technologies: ['Python', 'Pandas', 'SQL', 'Power BI'],
      objectives: [
        'Identify top-selling products.',
        'Understand monthly sales trends.',
        'Find high-performing product categories.'
      ],
      steps: [
        'Collect or create an online sales dataset.',
        'Clean and organize the dataset.',
        'Calculate total revenue and product sales.',
        'Analyze monthly and category-wise performance.',
        'Create visualizations using Power BI.',
        'Present business insights in a report.'
      ],
      output: 'A sales analysis dashboard with revenue, product performance and monthly trends.'
    },
    {
      title: 'Customer Segmentation Analysis',
      level: 'Advanced',
      description: 'Group customers based on their purchasing behaviour and spending patterns.',
      technologies: ['Python', 'Pandas', 'NumPy', 'Scikit-learn', 'Matplotlib'],
      objectives: [
        'Understand customer behaviour.',
        'Identify different customer groups.',
        'Support targeted marketing decisions.'
      ],
      steps: [
        'Collect customer purchase data.',
        'Clean and prepare the dataset.',
        'Select useful customer features.',
        'Apply K-Means clustering.',
        'Visualize customer groups.',
        'Explain the results and business recommendations.'
      ],
      output: 'A customer segmentation report with visualized customer groups.'
    }
  ],

  'Web Developer': [
    {
      title: 'Personal Portfolio Website',
      level: 'Beginner',
      description: 'Build a professional portfolio website to showcase your skills, education and projects.',
      technologies: ['HTML', 'CSS', 'JavaScript', 'Bootstrap'],
      objectives: [
        'Create a professional online profile.',
        'Showcase technical skills and projects.',
        'Provide contact information.'
      ],
      steps: [
        'Plan the website sections.',
        'Create the HTML page structure.',
        'Style the pages using CSS and Bootstrap.',
        'Add interactive features using JavaScript.',
        'Make the website responsive.',
        'Test all links and sections.'
      ],
      output: 'A responsive personal portfolio website.'
    },
    {
      title: 'Online Course Platform',
      level: 'Intermediate',
      description: 'Develop a website where students can browse courses, register and view learning materials.',
      technologies: ['React', 'JavaScript', 'Bootstrap', 'Flask', 'SQLite'],
      objectives: [
        'Create a course browsing system.',
        'Support student registration and login.',
        'Display course information and learning content.'
      ],
      steps: [
        'Design the home page and course listing.',
        'Create reusable React components.',
        'Build registration and login forms.',
        'Develop Flask REST API endpoints.',
        'Store user and course details in SQLite.',
        'Connect the frontend and backend.',
        'Test the complete application.'
      ],
      output: 'A working online learning platform with user authentication and course browsing.'
    },
    {
      title: 'E-Commerce Website',
      level: 'Advanced',
      description: 'Build an online shopping website with product listings, cart management and order processing.',
      technologies: ['React', 'JavaScript', 'Flask', 'SQLite', 'Bootstrap'],
      objectives: [
        'Display products and product details.',
        'Allow users to manage a shopping cart.',
        'Build an order management system.'
      ],
      steps: [
        'Design the shopping website interface.',
        'Create product listing and detail pages.',
        'Implement cart functionality.',
        'Create backend product and order APIs.',
        'Store products and orders in SQLite.',
        'Connect the frontend with backend APIs.',
        'Test the shopping workflow.'
      ],
      output: 'A functional e-commerce website with product browsing and cart management.'
    }
  ],

  'Python Developer': [
    {
      title: 'Student Management System',
      level: 'Beginner',
      description: 'Create a Python application to manage student records and academic information.',
      technologies: ['Python', 'SQLite'],
      objectives: [
        'Store student information.',
        'Perform CRUD operations.',
        'Search and update student records.'
      ],
      steps: [
        'Create the Python project.',
        'Design the student database table.',
        'Add student registration functionality.',
        'Implement viewing, updating and deleting records.',
        'Add search functionality.',
        'Test all operations.'
      ],
      output: 'A Python-based student record management application.'
    },
    {
      title: 'Weather Information Application',
      level: 'Intermediate',
      description: 'Create an application that displays weather information for a selected city using a weather API.',
      technologies: ['Python', 'Flask', 'REST API', 'HTML', 'CSS'],
      objectives: [
        'Understand API integration.',
        'Retrieve weather information.',
        'Display results in a user-friendly interface.'
      ],
      steps: [
        'Create a Flask application.',
        'Connect to a weather data API.',
        'Accept a city name from the user.',
        'Retrieve weather information.',
        'Display temperature and weather conditions.',
        'Handle invalid city names and API errors.'
      ],
      output: 'A weather application that displays information for selected cities.'
    },
    {
      title: 'Automated File Organizer',
      level: 'Advanced',
      description: 'Develop a Python tool that automatically organizes files into folders based on file type.',
      technologies: ['Python', 'OS Module', 'Pathlib', 'Shutil'],
      objectives: [
        'Reduce manual file organization.',
        'Group files by their extensions.',
        'Automate repetitive file management.'
      ],
      steps: [
        'Create a Python script.',
        'Select a folder to organize.',
        'Read files using the OS or Pathlib module.',
        'Identify file extensions.',
        'Create folders for different file types.',
        'Move files using Shutil.',
        'Test using sample files.'
      ],
      output: 'A Python automation tool that organizes files into separate folders.'
    }
  ],

  'Cyber Security Analyst': [
    {
      title: 'Password Strength Checker',
      level: 'Beginner',
      description: 'Build a tool that checks password strength and provides suggestions for stronger passwords.',
      technologies: ['Python', 'Regular Expressions'],
      objectives: [
        'Understand password security.',
        'Check password length and character variety.',
        'Provide password improvement suggestions.'
      ],
      steps: [
        'Create a Python application.',
        'Accept a password as input.',
        'Check its length and character types.',
        'Evaluate common password weaknesses.',
        'Display a strength rating.',
        'Show suggestions for improvement.'
      ],
      output: 'A password strength checker with security recommendations.'
    },
    {
      title: 'Network Traffic Analysis',
      level: 'Intermediate',
      description: 'Study network traffic using sample packet captures to understand protocols and communication patterns.',
      technologies: ['Wireshark', 'Networking', 'TCP/IP'],
      objectives: [
        'Understand network protocols.',
        'Identify common traffic patterns.',
        'Learn basic network troubleshooting.'
      ],
      steps: [
        'Set up Wireshark in a lab environment.',
        'Capture traffic from your own test network.',
        'Filter packets by protocol.',
        'Examine TCP, UDP and DNS traffic.',
        'Identify unusual patterns in the sample capture.',
        'Prepare a network analysis report.'
      ],
      output: 'A network traffic analysis report with packet observations.'
    },
    {
      title: 'Security Log Monitoring System',
      level: 'Advanced',
      description: 'Create a basic defensive monitoring tool that examines sample system logs and highlights suspicious activity.',
      technologies: ['Python', 'Pandas', 'Log Analysis', 'SQLite'],
      objectives: [
        'Understand system log analysis.',
        'Identify repeated failed login attempts.',
        'Generate security alerts from sample logs.'
      ],
      steps: [
        'Collect sample or generated system logs.',
        'Read and parse the log records.',
        'Identify failed login events.',
        'Count repeated attempts by source.',
        'Set thresholds for suspicious activity.',
        'Generate a summary report.'
      ],
      output: 'A defensive log monitoring tool that reports suspicious login patterns.'
    }
  ],

  'UI/UX Designer': [
    {
      title: 'Mobile App Login Design',
      level: 'Beginner',
      description: 'Design a clean and user-friendly login and registration experience for a mobile application.',
      technologies: ['Figma', 'Wireframing', 'UI Design'],
      objectives: [
        'Understand basic mobile interface design.',
        'Create consistent input fields and buttons.',
        'Improve form usability.'
      ],
      steps: [
        'Identify the target users.',
        'Create a basic login wireframe.',
        'Choose colours and typography.',
        'Design login and registration screens.',
        'Create a clickable prototype.',
        'Review the design for usability.'
      ],
      output: 'A mobile login and registration prototype in Figma.'
    },
    {
      title: 'Food Delivery App UI/UX',
      level: 'Intermediate',
      description: 'Design a food delivery application that allows users to browse restaurants and explore menus.',
      technologies: ['Figma', 'User Research', 'Wireframing', 'Prototyping'],
      objectives: [
        'Understand the food ordering journey.',
        'Create easy navigation.',
        'Design a smooth ordering experience.'
      ],
      steps: [
        'Identify user needs through basic research.',
        'Create user personas.',
        'Prepare user journey maps.',
        'Design home, restaurant and menu screens.',
        'Create an interactive prototype.',
        'Collect feedback and improve the design.'
      ],
      output: 'A clickable food delivery app prototype.'
    },
    {
      title: 'E-Learning Dashboard Design',
      level: 'Advanced',
      description: 'Design a student dashboard that displays course progress, learning activities and achievements.',
      technologies: ['Figma', 'UI Design', 'UX Research', 'Prototyping'],
      objectives: [
        'Create a clear student dashboard.',
        'Display learning progress visually.',
        'Improve navigation and accessibility.'
      ],
      steps: [
        'Research student dashboard requirements.',
        'Create user personas and wireframes.',
        'Design progress cards and charts.',
        'Create course and achievement sections.',
        'Build an interactive prototype.',
        'Conduct usability testing.',
        'Improve the design based on feedback.'
      ],
      output: 'A complete interactive e-learning dashboard prototype.'
    }
  ]
}

export default function ProjectSuggestions() {
  const { userCareerId } = useParams()

  const [careerName, setCareerName] = useState('')
  const [expandedProject, setExpandedProject] = useState(0)
  const [loading, setLoading] = useState(true)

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
      } finally {
        setLoading(false)
      }
    }

    loadCareer()
  }, [userCareerId])

  const projects = projectData[careerName] || []

  return (
    <div className="container py-5">
      <Link to="/dashboard" className="btn btn-outline-secondary mb-4">
        <ArrowLeft size={17} className="me-2" />
        Back to Dashboard
      </Link>

      <div
        className="rounded-4 p-4 p-md-5 mb-4 text-white"
        style={{
          background: 'linear-gradient(120deg, #7c3aed, #2563eb)',
          boxShadow: '0 12px 35px rgba(79,70,229,0.18)'
        }}
      >
        <div className="d-flex align-items-center gap-2 mb-3">
          <Lightbulb size={27} />
          <span className="fw-semibold">CAREER LAUNCHPAD</span>
        </div>

        <h1 className="fw-bold mb-2">Real-World Project Suggestions</h1>

        <p className="opacity-75 mb-3">
          Apply your skills through practical projects and build
          experience that you can explain in interviews.
        </p>

        <span className="badge bg-light text-dark">
          {loading ? 'Loading career...' : careerName || 'Career not found'}
        </span>
      </div>

      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" />
          <p className="mt-3 text-secondary">Loading project suggestions...</p>
        </div>
      ) : projects.length === 0 ? (
        <div className="alert alert-warning rounded-4">
          No project suggestions are available for this career yet.
          Please check the selected career name.
        </div>
      ) : (
        <>
          <div className="d-flex align-items-center gap-2 mb-3">
            <Rocket className="text-primary" size={25} />
            <h4 className="fw-bold mb-0">Projects for {careerName}</h4>
          </div>

          <p className="text-secondary mb-4">
            Choose a project, follow the implementation steps and
            complete the expected output.
          </p>

          <div className="row g-4">
            {projects.map((project, index) => (
              <div className="col-12" key={project.title}>
                <div className="card border-0 shadow-sm rounded-4 overflow-hidden">
                  <div className="card-body p-4">
                    <div className="d-flex flex-wrap justify-content-between gap-2 mb-3">
                      <span className="badge bg-primary-subtle text-primary">
                        Project {index + 1}
                      </span>

                      <span className="badge bg-light text-dark">
                        {project.level}
                      </span>
                    </div>

                    <h4 className="fw-bold">{project.title}</h4>

                    <p className="text-secondary">
                      {project.description}
                    </p>

                    <div className="mb-3">
                      <h6 className="fw-bold">
                        <Code2 size={18} className="me-2 text-primary" />
                        Technologies Required
                      </h6>

                      <div className="d-flex flex-wrap gap-2 mt-2">
                        {project.technologies.map(technology => (
                          <span
                            key={technology}
                            className="badge bg-light text-dark border p-2"
                          >
                            {technology}
                          </span>
                        ))}
                      </div>
                    </div>

                    <button
                      className="btn btn-outline-primary"
                      onClick={() =>
                        setExpandedProject(
                          expandedProject === index ? -1 : index
                        )
                      }
                    >
                      {expandedProject === index
                        ? 'Hide Project Details'
                        : 'View Project Details'}
                    </button>

                    {expandedProject === index && (
                      <div className="mt-4">
                        <div className="bg-light rounded-3 p-3 mb-3">
                          <h6 className="fw-bold">
                            <Target size={18} className="me-2 text-primary" />
                            Project Objectives
                          </h6>

                          {project.objectives.map((objective, i) => (
                            <p className="mb-2" key={i}>
                              <CheckCircle2
                                size={16}
                                className="text-success me-2"
                              />
                              {objective}
                            </p>
                          ))}
                        </div>

                        <h6 className="fw-bold mb-3">
                          <BookOpen size={18} className="me-2 text-primary" />
                          Implementation Steps
                        </h6>

                        <div className="list-group list-group-flush mb-4">
                          {project.steps.map((step, i) => (
                            <div
                              className="list-group-item px-0 py-3"
                              key={i}
                            >
                              <div className="d-flex gap-3">
                                <span
                                  className="rounded-circle bg-primary text-white d-flex align-items-center justify-content-center flex-shrink-0"
                                  style={{
                                    width: 30,
                                    height: 30,
                                    fontSize: 13
                                  }}
                                >
                                  {i + 1}
                                </span>

                                <span>{step}</span>
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className="rounded-3 p-3 border border-success">
                          <h6 className="fw-bold text-success">
                            <Rocket size={18} className="me-2" />
                            Expected Output
                          </h6>

                          <p className="mb-0">{project.output}</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
