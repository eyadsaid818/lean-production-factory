/* =========================================================================
   CONTENT: every piece of educational text on the site.
   Source: "Lean Production: Features & Methods" (IB DP Business Management,
   Unit 5.3 HL, InThinking). Nothing here comes from anywhere else.
   ========================================================================= */
const CONTENT = {
  /* ---------- Overview (front page + floor intro) ---------- */
  lean: {
    definition:
      "Lean production is a philosophy or organizational culture about streamlining production processes in order to increase efficiency and reduce waste.",
    floor: {
      eyebrow: "Unit 5.3 · Overview",
      title: "Welcome to the factory floor",
      html: `
        <p>Lean production is a philosophy or organizational culture about streamlining production processes in order to <strong>increase efficiency</strong> and <strong>reduce waste</strong>, without compromising quality. It can be applied to every functional area of a business.</p>
        <p>It aims to minimize costs by eliminating waste, making the organization more efficient and more responsive to changing market needs.</p>
        <div class="grid2">
          <div class="mini"><span class="tag">AO1 · Features</span><p>Less waste<br>Greater efficiency</p></div>
          <div class="mini"><span class="tag">AO2 · Methods</span><p>Continuous improvement (Kaizen)<br>Just-in-time (JIT)</p></div>
        </div>
        <p class="note">Use the bar at the bottom to visit each belt and the managers' balcony.</p>`,
    },
  },

  /* ---------- Feature 1: Less waste ---------- */
  wasteIntro: {
    eyebrow: "Feature 1 · AO1",
    title: "Less waste",
    html: `
      <p>In production, <strong>waste</strong> refers to any source of operational inefficiency. Lean production, which began in Japanese manufacturing, means getting things done correctly the first time round and using fewer resources, or using them more effectively, for the same output.</p>
      <p>The 8 sources of waste (<em>muda</em> in Japanese) spell <strong>DOWNTIME</strong>. Find all 8 on this belt.</p>
      <div class="callout"><strong>X-efficiency</strong> is the extent to which a firm minimizes waste, reducing costs and maximizing output. It is crucial for staying competitive and profitable in the long term. <strong>X-inefficiency</strong> (caused by managerial incompetence, a lack of motivation, bureaucracy, and outdated methods and technologies) hinders sustainability.</div>`,
  },

  wastes: [
    {
      key: "defects", letter: "D", name: "Defects",
      what: "Output that is substandard, so it has to be re-produced or re-processed, and then inspected. This wastes the organization's time, resources and money.",
      example: "Carrot cakes not made to the required specifications (size, texture and taste) need more time and money for the defects to be corrected.",
      exampleSrc: "ATL Activity 1",
    },
    {
      key: "overproduction", letter: "O", name: "Overproduction",
      what: "Producing more output than necessary (more than the amount demanded by customers), which ultimately leads to waste.",
      example: "A bakery produces more carrot cakes than the orders placed by its customers.",
      exampleSrc: "ATL Activity 1",
    },
    {
      key: "waiting", letter: "W", name: "Waiting times",
      what: "Delays in the production process.",
      example: "Work stops and waits because of disorganized procedures, a lack of training and/or inefficient machinery.",
      exampleSrc: "Causes named in the source",
    },
    {
      key: "talent", letter: "N", name: "Non-utilized talents or resources",
      what: "Underutilizing a firm's human and physical resources (machinery, equipment, talents, skills, experiences or knowledge) leads to inefficiencies.",
      example: "A machine sits idle under a cover while a worker's skills, experience and ideas go unused.",
      exampleSrc: "Resources named in the source",
    },
    {
      key: "transportation", letter: "T", name: "Transportation",
      what: "Unnecessary and excessive transportation adds to production costs yet reduces efficiency.",
      example: "Poor handling, packaging or transportation of cakes (which spoil easily) leads to dissatisfied customers who demand refunds or compensation.",
      exampleSrc: "ATL Activity 1",
    },
    {
      key: "inventory", letter: "I", name: "Inventory",
      what: "Stockpiling too much stock ties up liquidity and needs better stock control. Excess inventory is costly (insurance, maintenance) and risks being damaged, stolen or becoming obsolete, so there is a large opportunity cost.",
      example: "Holding too much perishable flour, sugar and carrots is wasteful and harms the firm's liquidity position.",
      exampleSrc: "ATL Activity 1",
    },
    {
      key: "motion", letter: "M", name: "Motion",
      what: "Excess worker movement between workstations or between job roles, which wastes time and reduces labour productivity.",
      example: "Formula 1 pit stops have evolved to cut stoppage time to less than 2 seconds by removing wasted movement.",
      exampleSrc: "Example in the source",
    },
    {
      key: "processing", letter: "E", name: "Excess processing",
      what: "Overprocessing: adding more features or functions to a product than customers need or prefer. It adds no real value for customers, yet adds to production costs.",
      example: "A product is given extra parts, finishes and layers of packaging that customers never asked for, raising costs without adding value.",
      exampleSrc: "Illustration of the source definition",
    },
  ],

  /* ---------- Feature 2: Greater efficiency ---------- */
  efficiency: {
    eyebrow: "Feature 2 · AO1",
    title: "Greater efficiency",
    html: `
      <p><strong>Efficiency</strong> means using resources more productively to generate output. There is greater efficiency if an organization produces more goods and/or services using the same or fewer resources (inputs).</p>
      <h4>Achieved through</h4>
      <ul class="ticks">
        <li>Improved level of motivation in the workplace</li>
        <li>Improved technologies and capital equipment</li>
        <li>Improved training and development for all employees</li>
      </ul>
      <h4>Lean production also aims to</h4>
      <ul>
        <li>Increase resource flexibility, e.g. a multi-skilled workforce</li>
        <li>Eliminate production processes that add no value to output</li>
        <li>Manage the supply chain to improve operational efficiency</li>
      </ul>
      <p>Lean production is good for economic sustainability (and so profits) and for ecological sustainability.</p>
      <div class="callout green"><strong>Case study: Japan's lean trains.</strong> A Japanese rail company apologised after one of its trains left 20 seconds early, which shows how seriously lean, precise operations are taken. <span class="src">(The Guardian)</span></div>`,
  },

  machines: [
    {
      key: "sales", name: "Sales per person", unit: "sales ÷ staff",
      html: `<p>Compares the sales generated with the number of people employed. More sales from the same or fewer staff means greater efficiency.</p>`,
    },
    {
      key: "worker", name: "Output per worker", unit: "output ÷ workers",
      html: `<p>How much each worker produces. Higher output from the same workforce shows labour is being used more productively.</p>`,
    },
    {
      key: "machine", name: "Output per machine hour", unit: "output ÷ machine hours",
      html: `<p>How much is produced for every hour a machine runs. Improved technologies and capital equipment raise this measure.</p>`,
    },
    {
      key: "cost", name: "Average cost per unit", unit: "total cost ÷ output",
      html: `<p>The cost of producing each unit of output. Here a <strong>lower</strong> figure means greater efficiency: the same output from fewer resources.</p>`,
    },
  ],
  machineFooter:
    "Efficiency can be measured in a number of ways, depending on the context of the business organization.",

  /* ---------- Method 1: Kaizen ---------- */
  kaizen: {
    eyebrow: "Method 1 · AO2 · HL",
    title: "Continuous improvement (Kaizen)",
    html: `
      <p><strong>Kaizen</strong> is the Japanese process and philosophy of lean production that makes continuous, small, incremental improvements to production processes to achieve greater efficiency. The word means <em>'change for the better'</em>: it builds an organizational culture of continuous improvement.</p>
      <p><strong>Employee empowerment</strong> is a key requirement. Senior managers must delegate, giving staff responsibility to suggest improvements, often in regular scheduled meetings. Not every idea will be feasible, but some will add value.</p>
      <div class="procon">
        <div class="pro"><h4>Advantages</h4><ul>
          <li>Workers feel respected and valued, which raises motivation and labour productivity</li>
          <li>Employees are more receptive to small, incremental changes than to highly disruptive ones</li>
        </ul></div>
        <div class="con"><h4>Disadvantages</h4><ul>
          <li>Time consuming and expensive to embed (meetings, training and upskilling)</li>
          <li>All staff must believe in it and commit the effort</li>
          <li>Staff may resent the use of their time and feel decisions are managers' responsibility</li>
        </ul></div>
      </div>
      <h4>10 key principles</h4>
      <ol class="principles">
        <li><b>Emphasize process improvement</b>: a better process brings a better outcome</li>
        <li><b>Focus on eliminating waste</b>: time, resources and materials</li>
        <li><b>Place emphasis on teamwork</b>: all employees, at all levels</li>
        <li><b>Empower employees</b>: they take responsibility for driving improvement</li>
        <li><b>Utilize big data and data analytics</b>: find opportunities, assess changes</li>
        <li><b>Pursue incremental improvements</b>: radical change is disruptive, risky and expensive</li>
        <li><b>Promote process standardization</b>: consistency, minimal variation in output</li>
        <li><b>The pursuit of perfection</b>: unattainable, but always the aim</li>
        <li><b>Customer orientation</b>: understand and fulfil customer needs</li>
        <li><b>Embrace change</b>: change is necessary for advancement</li>
      </ol>`,
  },

  /* ---------- Method 2: JIT ---------- */
  jit: {
    eyebrow: "Method 2 · AO2 · HL",
    title: "Just-in-time (JIT)",
    html: `
      <p><strong>Just-in-time (JIT)</strong> is a lean method of stock control where materials and components are scheduled to arrive precisely when they are needed in production. It aims to eliminate buffer stock.</p>
      <p>JIT relies on regular orders to suppliers rather than large, irregular ones. Many large supermarkets use automated JIT systems: checkout scanners link to stock control, which orders from suppliers automatically so shelves stay stocked.</p>
      <table class="compare">
        <thead><tr><th></th><th>Just-in-time (JIT)</th><th>Just-in-case (JIC)</th></tr></thead>
        <tbody>
          <tr><td>Stock held</td><td>No buffer stock</td><td>Large quantities, in case of unexpected orders or supply problems</td></tr>
          <tr><td>Ordering</td><td>Regular, small orders</td><td>Large purchases of stock</td></tr>
          <tr><td>Lean?</td><td>Yes</td><td>No: high storage costs, stock may be damaged or go out of date, and it harms cash (liquidity)</td></tr>
        </tbody>
      </table>
      <div class="procon">
        <div class="pro"><h4>Advantages</h4><ul>
          <li>No buffer stock, so lower stock-management costs and waste</li>
          <li>Avoids the opportunity costs of stockpiling: storage, insurance, maintenance, security, damaged or obsolete stock</li>
          <li>Improves the firm's cash (liquidity) position</li>
          <li>Workers must get things right first time, as there are no spare stocks</li>
        </ul></div>
        <div class="con"><h4>Disadvantages</h4><ul>
          <li>Frequent small orders mean relatively high administrative and implementation costs</li>
          <li>No bulk-buying economies of scale</li>
          <li>Risk of running out of stock if demand is higher than expected</li>
          <li>Inflexible, so greater risk from unforeseen circumstances</li>
          <li>Total reliance on third-party suppliers; local, reliable suppliers are essential but not always possible</li>
        </ul></div>
      </div>
      <div class="callout green"><strong>Case study: Evergreen, Suez Canal (2021).</strong> A 400-metre cargo ship got stuck for almost a week in the canal (under 300 m wide), blocking 422 ships and carrying about 1,800 containers. About 12% of world trade (roughly $400 million per hour) passes through the canal, so the backlog showed the limits of relying on JIT delivery.</div>
      <div class="callout amber"><strong>Exam context.</strong> May 2024, Paper 2 TZ1 (Novus Orbis PLC), Q2(d): explain one disadvantage of implementing JIT production.</div>`,
  },

  truck: {
    eyebrow: "Method 2 · JIT in action",
    title: "Delivery arriving just in time",
    html: `
      <p>This supplier delivers materials straight to the start of the belt, precisely when production needs them, so no buffer stock is held.</p>
      <p>The risk: total reliance on the supplier delivering the right products at the right time. If the truck is late, the line stops.</p>`,
  },

  stockpile: {
    eyebrow: "The opposite of JIT",
    title: "Just-in-case (JIC) stockpile",
    html: `
      <p>A <strong>just-in-case</strong> system holds large quantities of stock in case of an unexpected order or a supply chain problem, such as a late delivery. The source gives Coca-Cola as an example of a business using JIC.</p>
      <p>It is <strong>not lean</strong>: storage costs are high, stock may be damaged or go out of date, and buying large volumes ties up money, harming the firm's cash (liquidity) position.</p>`,
  },

  topTip:
    "Lean production can never truly be achieved, but it becomes an attitude organizations adopt as they continually cut unnecessary costs, reduce defects and improve efficiency.",

  /* ---------- Glossary (both key-term tables in the source) ---------- */
  keyTerms: [
    ["Efficiency", "Using resources more productively to generate output: producing outputs with the minimum inputs, time or effort."],
    ["Incremental improvement", "Small and regular changes made over time to improve quality, efficiency or productivity. The basis of Kaizen."],
    ["Just-in-case (JIC)", "Stock control requiring producers to hold large quantities of stock in case of an unexpected order or a supply chain problem."],
    ["Just-in-time (JIT)", "A lean method of stock control where materials and components arrive precisely when needed in production."],
    ["Kaizen", "The Japanese process and philosophy of lean production that develops a culture of continuous improvement in incremental steps."],
    ["Lean production", "A philosophy or organizational culture about streamlining production processes to increase efficiency and reduce waste."],
    ["Productivity", "Output per unit of input (e.g. labour productivity), often improved by eliminating waste and improving work processes."],
    ["Stock control", "Monitoring and controlling inventory levels to ensure sufficient supply without overstocking."],
    ["Stockpiling", "Occurs in JIC systems when firms build large inventories in case of supply chain disruptions."],
    ["Supply chain", "The organizations and processes involved in producing and delivering a product to customers; critical to effective JIT."],
    ["Waste", "Any source of operational inefficiency: any process or activity that does not add value to the product."],
  ],
};
