// One shared skill list for every field.
// Each entry: [id, display name, field, pattern source (matched against lower-cased text), default learning hours]
// The pattern lists the common spellings of the same skill, so "ROS 2", "ros2" and
// "Robot Operating System" all map to one id. Learning hours are rough defaults that
// users can change in the simulator.

const SKILLS = [
  // Programming languages
  ["python", "Python", "software", String.raw`\bpython\b`, 40],
  ["cpp", "C++", "software", String.raw`c\+\+|\bcpp\b`, 80],
  ["c", "C", "software", String.raw`\bc(?=\s*(?:,|/|and|or)\s*c\+\+)|\bc programming\b|\bembedded c\b|\bansi c\b|\bin c\b(?!\+|#)`, 50],
  ["java", "Java", "software", String.raw`\bjava\b(?!script)`, 60],
  ["javascript", "JavaScript", "software", String.raw`javascript|\bes6\b`, 40],
  ["typescript", "TypeScript", "software", String.raw`typescript`, 20],
  ["go", "Go", "software", String.raw`\bgolang\b|\bgo\b(?= (?:language|programming|services|microservices|developer|engineer))|(?:in|with|using) go\b|(?:python|java|rust|c\+\+|ruby|scala|kotlin|node(?:\.js)?)\s*(?:,|/|and|or)\s*go\b|\bgo\s*(?:,|/|and|or)\s*(?:python|java|rust|c\+\+|ruby|scala|kotlin)\b`, 40],
  ["rust", "Rust", "software", String.raw`\brust\b`, 60],
  ["kotlin", "Kotlin", "software", String.raw`\bkotlin\b`, 40],
  ["swift", "Swift", "software", String.raw`\bswift\b(?!ly)`, 40],
  ["csharp", "C#", "software", String.raw`c#|\.net\b|\bdotnet\b`, 50],
  ["scala", "Scala", "software", String.raw`\bscala\b`, 50],
  ["r", "R", "data", String.raw`\br\b(?= (?:programming|language|studio|or python|and python))|\brstudio\b|python (?:or|and|/) r\b`, 30],
  ["matlab", "MATLAB", "engineering", String.raw`\bmatlab\b|simulink`, 30],
  ["bash", "Shell scripting", "software", String.raw`\bbash\b|shell script`, 15],

  // Core computer science
  ["dsa", "Data structures & algorithms", "software", String.raw`data structures|algorithmic problem|competitive programming|leetcode`, 120],
  ["oop", "Object-oriented design", "software", String.raw`object[- ]oriented|\booop?\b`, 20],
  ["system_design", "System design", "software", String.raw`system design|distributed systems?|scalab(?:le|ility) systems`, 60],
  ["os", "Operating systems", "software", String.raw`(?<!robot )operating systems?\b|\bos internals\b|\bkernel\b`, 40],
  ["networking", "Computer networks", "software", String.raw`computer networking|network protocols|networking fundamentals|tcp/ip|computer networks?`, 30],
  ["concurrency", "Concurrency", "software", String.raw`multi-?thread|concurren|parallel programming`, 30],
  ["linux", "Linux", "software", String.raw`\blinux\b|\bunix\b`, 20],
  ["git", "Git", "software", String.raw`\bgit\b|github|gitlab|version control`, 8],
  ["testing", "Software testing", "software", String.raw`unit test|test automation|automated testing|\btdd\b|pytest|jest\b|selenium`, 20],

  // Web and backend
  ["react", "React", "web", String.raw`\breact(?:\.?js)?\b(?! native)`, 40],
  ["react_native", "React Native", "web", String.raw`react native`, 30],
  ["angular", "Angular", "web", String.raw`\bangular\b`, 40],
  ["vue", "Vue", "web", String.raw`\bvue(?:\.?js)?\b`, 30],
  ["html_css", "HTML & CSS", "web", String.raw`\bhtml5?\b|\bcss3?\b`, 15],
  ["nodejs", "Node.js", "web", String.raw`\bnode(?:\.?js)?\b`, 30],
  ["express", "Express", "web", String.raw`\bexpress(?:\.?js)?\b`, 10],
  ["django", "Django", "web", String.raw`\bdjango\b`, 30],
  ["flask_fastapi", "Flask / FastAPI", "web", String.raw`\bflask\b|fastapi`, 15],
  ["spring", "Spring Boot", "web", String.raw`spring boot|\bspring\b(?= framework| mvc)`, 40],
  ["rest_api", "REST APIs", "web", String.raw`\brest(?:ful)? (?:apis?|services)|\brestful\b|api design|web services|\bapis\b`, 15],
  ["graphql", "GraphQL", "web", String.raw`graphql`, 15],
  ["microservices", "Microservices", "web", String.raw`micro-?services`, 25],
  ["android", "Android", "web", String.raw`\bandroid\b`, 60],
  ["ios", "iOS", "web", String.raw`\bios\b(?! xr)`, 60],

  // Data and databases
  ["sql", "SQL", "data", String.raw`\bsql\b|postgres|mysql|sqlite|relational database`, 25],
  ["nosql", "NoSQL databases", "data", String.raw`nosql|mongodb|cassandra|dynamodb|redis`, 20],
  ["spark", "Spark", "data", String.raw`\bspark\b|pyspark`, 30],
  ["kafka", "Kafka", "data", String.raw`\bkafka\b`, 20],
  ["airflow", "Airflow / ETL", "data", String.raw`airflow|\betl\b|data pipelines?`, 25],
  ["pandas", "Pandas / NumPy", "data", String.raw`pandas|numpy`, 20],
  ["statistics", "Statistics", "data", String.raw`statistic|probability|hypothesis test|a/b test`, 40],
  ["tableau_powerbi", "Tableau / Power BI", "data", String.raw`tableau|power ?bi|looker`, 15],
  ["excel", "Excel", "business", String.raw`microsoft excel|\bms excel\b|advanced excel|excel (?:skills|models|proficiency)|spreadsheets?`, 10],

  // Machine learning and AI
  ["ml", "Machine learning", "ml", String.raw`machine learning|\bml\b|scikit|sklearn|xgboost`, 80],
  ["deep_learning", "Deep learning", "ml", String.raw`deep learning|neural networks?`, 60],
  ["pytorch", "PyTorch", "ml", String.raw`pytorch|\btorch\b`, 30],
  ["tensorflow", "TensorFlow", "ml", String.raw`tensorflow|\bkeras\b`, 30],
  ["nlp", "NLP", "ml", String.raw`\bnlp\b|natural language processing|text classification`, 40],
  ["llm", "LLMs", "ml", String.raw`\bllms?\b|large language models?|generative ai|\bgenai\b|\brag\b|prompt engineering|transformers?\b`, 30],
  ["computer_vision", "Computer vision", "ml", String.raw`computer vision|image processing|object detection|image segmentation|\bcv\b(?= (?:models|algorithms|pipelines))`, 50],
  ["opencv", "OpenCV", "ml", String.raw`opencv`, 15],
  ["reinforcement_learning", "Reinforcement learning", "ml", String.raw`reinforcement learning|\brl\b(?= (?:algorithms|policies|agents))`, 50],
  ["mlops", "MLOps", "ml", String.raw`mlops|model deployment|model serving|mlflow|kubeflow`, 30],
  ["distributed_training", "Distributed training", "ml", String.raw`distributed training|\bddp\b|deepspeed|\bfsdp\b|multi-gpu`, 30],
  ["cuda", "CUDA / GPU programming", "ml", String.raw`\bcuda\b|gpu programming|\btriton\b`, 50],

  // Cloud and DevOps
  ["aws", "AWS", "cloud", String.raw`\baws\b|amazon web services|\bec2\b|\bs3\b|lambda functions?`, 30],
  ["gcp", "GCP", "cloud", String.raw`\bgcp\b|google cloud`, 30],
  ["azure", "Azure", "cloud", String.raw`\bazure\b`, 30],
  ["docker", "Docker", "cloud", String.raw`docker|containeri[sz]`, 12],
  ["kubernetes", "Kubernetes", "cloud", String.raw`kubernetes|\bk8s\b|\bhelm\b`, 30],
  ["ci_cd", "CI/CD", "cloud", String.raw`ci/cd|\bci\b(?:\s*/\s*cd)?(?= pipelines?)|continuous (?:integration|delivery|deployment)|jenkins|github actions`, 12],
  ["terraform", "Terraform / IaC", "cloud", String.raw`terraform|infrastructure as code|\biac\b|cloudformation`, 20],
  ["security", "Security", "cloud", String.raw`application security|information security|cyber ?security|security engineering|cryptograph|\bowasp\b|penetration test`, 40],

  // Robotics and autonomy
  ["ros", "ROS / ROS 2", "robotics", String.raw`\bros ?2?\b|robot operating system`, 40],
  ["slam", "SLAM", "robotics", String.raw`\bslam\b|simultaneous locali[sz]ation`, 50],
  ["localization", "Localization", "robotics", String.raw`locali[sz]ation|odometry|state estimation`, 40],
  ["sensor_fusion", "Sensor fusion", "robotics", String.raw`sensor fusion|kalman|\bekf\b|particle filter`, 40],
  ["motion_planning", "Motion planning", "robotics", String.raw`path planning|motion planning|trajectory (?:planning|optimi[sz]ation)|\bnav2\b|navigation stack`, 50],
  ["controls", "Control systems", "robotics", String.raw`control systems?|control theory|\bpid\b|\bmpc\b|model predictive control|feedback control`, 50],
  ["lidar", "LiDAR / 3D perception", "robotics", String.raw`lidar|point clouds?|\bpcl\b`, 30],
  ["perception", "Perception", "robotics", String.raw`\bperception\b`, 40],
  ["kinematics", "Kinematics & dynamics", "robotics", String.raw`kinematics|rigid body dynamics|robot dynamics|manipulator`, 40],
  ["simulation", "Robotics simulation", "robotics", String.raw`gazebo|isaac sim|mujoco|\bwebots\b|pybullet`, 20],

  // Embedded and electronics
  ["embedded", "Embedded systems", "embedded", String.raw`embedded (?:systems?|software|c\b|linux|development|engineer|hardware|programming)|firmware|microcontroller|\bmcu\b|\bstm32\b|arduino|esp32`, 60],
  ["rtos", "RTOS", "embedded", String.raw`\brtos\b|freertos|zephyr|real-time operating`, 30],
  ["protocols", "Embedded protocols", "embedded", String.raw`\bi2c\b|\bspi\b|\buart\b|\bcan bus\b|\bcan\b(?= protocol| bus)|\bmodbus\b`, 20],
  ["pcb", "PCB design", "embedded", String.raw`\bpcb\b|altium|kicad|schematic design`, 40],
  ["fpga", "FPGA / HDL", "embedded", String.raw`\bfpga\b|verilog|\bvhdl\b|systemverilog|\brtl\b`, 60],
  ["vlsi", "VLSI", "embedded", String.raw`\bvlsi\b|\basics?\b(?! skills| knowledge| understanding)|physical design|static timing`, 80],
  ["signal_processing", "Signal processing", "embedded", String.raw`signal processing|\bdsp\b`, 40],
  ["power_electronics", "Power electronics", "embedded", String.raw`power electronics|motor control|inverters?\b|battery management|\bbms\b`, 50],

  // Mechanical and manufacturing
  ["cad", "CAD", "mechanical", String.raw`\bcad\b|solidworks|catia|\bcreo\b|autocad|fusion 360|\bnx\b(?= cad)|siemens nx|inventor\b`, 40],
  ["fea", "FEA / simulation", "mechanical", String.raw`\bfea\b|finite element|ansys|abaqus|structural analysis`, 50],
  ["cfd", "CFD", "mechanical", String.raw`\bcfd\b|computational fluid|ansys fluent|openfoam`, 50],
  ["gdt", "GD&T", "mechanical", String.raw`gd&t|gd & t|geometric dimensioning|tolerance stack`, 20],
  ["manufacturing", "Manufacturing processes", "mechanical", String.raw`manufacturing process|machining|injection molding|sheet metal|\bdfm\b|\bdfma\b|additive manufacturing|3d printing|\bcnc\b`, 40],
  ["thermal", "Thermal engineering", "mechanical", String.raw`thermal (?:analysis|management|design)|heat transfer|thermodynamics`, 40],
  ["lean", "Lean / Six Sigma", "mechanical", String.raw`lean manufacturing|six sigma|kaizen|\b5s\b|\bfmea\b|root cause analysis`, 20],
  ["plc", "PLC / automation", "mechanical", String.raw`\bplc\b|\bscada\b|ladder logic|industrial automation`, 30],

  // Product, design and business
  ["figma", "Figma", "design", String.raw`figma|sketch app|adobe xd`, 15],
  ["ux_research", "User research", "design", String.raw`user research|usability test|ux research`, 25],
  ["product_management", "Product management", "business", String.raw`product management|product strategy|product roadmap|\bprd\b`, 40],
  ["financial_modeling", "Financial modeling", "business", String.raw`financial model|\bvaluations?\b|\bdcf\b`, 40],
  ["salesforce", "Salesforce / CRM", "business", String.raw`salesforce|\bcrm\b`, 20],
  ["seo", "SEO / marketing analytics", "business", String.raw`\bseo\b|\bsem\b|google analytics|growth marketing`, 20],
  ["communication", "Communication", "general", String.raw`communication skills|written and verbal|verbal and written|stakeholder management`, 0],
]

// Knowing the key skill shows the listed broader skills too (OpenCV work is computer vision work).
const IMPLIES = {
  opencv: ["computer_vision"], pytorch: ["deep_learning"], tensorflow: ["deep_learning"], deep_learning: ["ml"],
  computer_vision: ["ml"], nlp: ["ml"], llm: ["ml"], reinforcement_learning: ["ml"], distributed_training: ["deep_learning"],
  slam: ["localization"], sensor_fusion: ["localization"], lidar: ["perception"],
  express: ["nodejs"], nodejs: ["javascript"], react: ["javascript"], react_native: ["javascript"], angular: ["typescript"],
  typescript: ["javascript"], django: ["python"], flask_fastapi: ["python"], pandas: ["python"], spring: ["java"],
  kubernetes: ["docker"], rtos: ["embedded"], fpga: ["embedded"],
}

// Words that mean a whole block or sentence lists nice-to-have skills.
const PREFERRED_HEADING = String.raw`preferred|nice[- ]to[- ]have|bonus|good to have|plus\b|desired|desirable|additional (?:qualifications|skills)|what would make you stand out|stand out|extra credit|ideally`
const REQUIRED_HEADING = String.raw`requirements?|required|minimum qualifications|basic qualifications|must[- ]have|what you(?:'|’)ll need|what we(?:'|’)re looking for|you have|you bring|qualifications|who you are|about you|skills`

module.exports = { SKILLS, IMPLIES, PREFERRED_HEADING, REQUIRED_HEADING }
