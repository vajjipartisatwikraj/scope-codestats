/**
 * Five sample questions for SQLStudio, one per topic group of the catalogue, in mixed difficulty. They are
 * published by `npm run sql:seed-studio` (scripts/seedSqlStudio.js) exactly as an admin would publish
 * them: the expected rows are generated from the solution, never typed in.
 *
 * Each has the shape of the SQLStudio upload (see services/sqlStudio/sqlStudioService.js, publishProblem):
 * title, description (HTML), topic, difficultyLevel, marks, tags, schemaSql, solutionSql, testcases
 * [{ id, visible, seedSql }], hints, editorial, constraints.
 */
const EMPLOYEES = `CREATE TABLE employees (
  id INT PRIMARY KEY,
  name VARCHAR(50) NOT NULL,
  department VARCHAR(30) NOT NULL,
  salary DECIMAL(10,2) NOT NULL,
  hire_date DATE NOT NULL
);`;
module.exports = [
  {
    judgeQuestionId: "high-earners-in-engineering",
    title: "High earners in Engineering",
    topic: "basic-queries",
    difficultyLevel: "easy",
    marks: 10,
    tags: ["select", "where", "order-by"],
    description: `<p>The <code>employees</code> table lists everyone in the company. Find the people in the <strong>Engineering</strong> department who earn <strong>at least 60000</strong>.</p>
<p>Return two columns, <code>name</code> and <code>salary</code>. Show the highest salary first, and when two people earn the same, order them by name.</p>
<pre>employees(id, name, department, salary, hire_date)</pre>`,
    constraints: ["Return the columns in the order name, salary.", "A salary of exactly 60000 counts."],
    hints: ["Two conditions have to be true at once: the department and the salary.", "ORDER BY can take more than one column, each with its own direction."],
    editorial: `<p>Filter with <code>WHERE department = 'Engineering' AND salary &gt;= 60000</code>, then sort with <code>ORDER BY salary DESC, name</code>.</p>
<p>The comparison is <code>&gt;=</code>, not <code>&gt;</code>, because the boundary value must be included.</p>`,
    schemaSql: EMPLOYEES,
    solutionSql: "SELECT name, salary FROM employees WHERE department = 'Engineering' AND salary >= 60000 ORDER BY salary DESC, name;",
    testcases: [
      {
        id: "tc-01",
        visible: true,
        seedSql: `INSERT INTO employees (id, name, department, salary, hire_date) VALUES
(1, 'Asha', 'Engineering', 85000.00, '2021-03-15'),
(2, 'Ravi', 'Engineering', 58000.00, '2022-07-01'),
(3, 'Meera', 'Sales', 72000.00, '2020-01-10'),
(4, 'Kiran', 'Engineering', 60000.00, '2019-11-23'),
(5, 'Divya', 'HR', 65000.00, '2023-02-05');`,
      },
      {
        id: "tc-02",
        visible: true,
        seedSql: `INSERT INTO employees (id, name, department, salary, hire_date) VALUES
(1, 'Zoya', 'Engineering', 70000.00, '2020-05-04'),
(2, 'Arjun', 'Engineering', 70000.00, '2021-09-09'),
(3, 'Neha', 'Engineering', 95000.00, '2018-12-12');`,
      },
      {
        id: "tc-03",
        visible: false,
        seedSql: `INSERT INTO employees (id, name, department, salary, hire_date) VALUES
(1, 'Imran', 'Engineering', 45000.00, '2022-01-17'),
(2, 'Lata', 'Engineering', 52000.00, '2021-06-30'),
(3, 'Sunil', 'Sales', 90000.00, '2019-04-02');`,
      },
      {
        id: "tc-04",
        visible: false,
        seedSql: `INSERT INTO employees (id, name, department, salary, hire_date) VALUES
(1, 'Pooja', 'Engineering', 59999.99, '2023-03-03'),
(2, 'Rohit', 'Engineering', 60000.00, '2023-03-04'),
(3, 'Tara', 'Engineering Support', 80000.00, '2022-10-10'),
(4, 'Uday', 'Engineering', 120000.00, '2017-08-21'),
(5, 'Vikram', 'Engineering', 60000.00, '2020-02-02');`,
      },
    ],
  },
  {
    judgeQuestionId: "customer-total-spend",
    title: "Total spend per customer",
    topic: "joins",
    difficultyLevel: "medium",
    marks: 20,
    tags: ["left-join", "group-by", "coalesce"],
    description: `<p>An online shop keeps its <code>customers</code> and their <code>orders</code> in two tables.</p>
<pre>customers(id, name, city)
orders(id, customer_id, order_date, amount)</pre>
<p>For <strong>every</strong> customer, including those who never ordered, return their <code>name</code> and the total they spent as <code>total_spent</code>. A customer with no orders spent <code>0</code>.</p>
<p>List the biggest spenders first, and order customers who spent the same by name.</p>`,
    constraints: ["Every customer appears exactly once.", "Return the columns in the order name, total_spent."],
    hints: ["An inner join drops the customers who have no orders. Which join keeps them?", "SUM of nothing is NULL. COALESCE turns a NULL into a value you choose."],
    editorial: `<p>Join from <code>customers</code> with a <strong>LEFT JOIN</strong> so that customers without orders stay in the result, group by the customer, and add up the amounts.</p>
<p>For a customer without orders <code>SUM(o.amount)</code> is NULL, so wrap it: <code>COALESCE(SUM(o.amount), 0)</code>.</p>`,
    schemaSql: `CREATE TABLE customers (
  id INT PRIMARY KEY,
  name VARCHAR(50) NOT NULL,
  city VARCHAR(30) NOT NULL
);
CREATE TABLE orders (
  id INT PRIMARY KEY,
  customer_id INT NOT NULL,
  order_date DATE NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  FOREIGN KEY (customer_id) REFERENCES customers(id)
);`,
    solutionSql:
      "SELECT c.name, COALESCE(SUM(o.amount), 0) AS total_spent FROM customers c LEFT JOIN orders o ON o.customer_id = c.id GROUP BY c.id, c.name ORDER BY total_spent DESC, c.name;",
    testcases: [
      {
        id: "tc-01",
        visible: true,
        seedSql: `INSERT INTO customers (id, name, city) VALUES (1, 'Anita', 'Pune'), (2, 'Bharat', 'Delhi'), (3, 'Chitra', 'Chennai');
INSERT INTO orders (id, customer_id, order_date, amount) VALUES
(1, 1, '2024-01-05', 1200.50),
(2, 1, '2024-02-11', 800.00),
(3, 2, '2024-01-20', 450.25);`,
      },
      {
        id: "tc-02",
        visible: true,
        seedSql: `INSERT INTO customers (id, name, city) VALUES (1, 'Esha', 'Goa'), (2, 'Dev', 'Goa');`,
      },
      {
        id: "tc-03",
        visible: false,
        seedSql: `INSERT INTO customers (id, name, city) VALUES (1, 'Farah', 'Mumbai'), (2, 'Gopal', 'Mumbai'), (3, 'Hari', 'Kochi'), (4, 'Indu', 'Kochi');
INSERT INTO orders (id, customer_id, order_date, amount) VALUES
(1, 1, '2024-03-01', 500.00),
(2, 2, '2024-03-02', 300.00),
(3, 2, '2024-03-09', 200.00),
(4, 4, '2024-04-01', 500.00);`,
      },
      {
        id: "tc-04",
        visible: false,
        seedSql: `INSERT INTO customers (id, name, city) VALUES (1, 'Jaya', 'Jaipur'), (2, 'Kabir', 'Jaipur');
INSERT INTO orders (id, customer_id, order_date, amount) VALUES
(1, 1, '2024-05-01', 99999.99),
(2, 1, '2024-05-02', 0.01),
(3, 2, '2024-05-03', 0.50);`,
      },
    ],
  },
  {
    judgeQuestionId: "department-salary-summary",
    title: "Department salary summary",
    topic: "aggregation",
    difficultyLevel: "easy",
    marks: 10,
    tags: ["group-by", "count", "avg", "round"],
    description: `<p>Using the <code>employees</code> table, produce one row per department with:</p>
<ul>
<li><code>department</code></li>
<li><code>employee_count</code>, the number of employees in it</li>
<li><code>avg_salary</code>, the average salary <strong>rounded to 2 decimal places</strong></li>
</ul>
<p>Order the rows by department name.</p>
<pre>employees(id, name, department, salary, hire_date)</pre>`,
    constraints: ["Round the average with ROUND, to 2 decimal places.", "Return the columns in the order department, employee_count, avg_salary."],
    hints: ["Every column that is not inside an aggregate function belongs in GROUP BY.", "ROUND(value, 2) keeps two decimals."],
    editorial: `<p>Group the rows by <code>department</code> and use <code>COUNT(*)</code> and <code>AVG(salary)</code>.</p>
<p>The question asks for a rounded average, so the grader compares <code>ROUND(AVG(salary), 2)</code> exactly: an unrounded average such as 10000.3333 is a wrong answer.</p>`,
    schemaSql: EMPLOYEES,
    solutionSql:
      "SELECT department, COUNT(*) AS employee_count, ROUND(AVG(salary), 2) AS avg_salary FROM employees GROUP BY department ORDER BY department;",
    testcases: [
      {
        id: "tc-01",
        visible: true,
        seedSql: `INSERT INTO employees (id, name, department, salary, hire_date) VALUES
(1, 'Asha', 'Engineering', 80000.00, '2021-03-15'),
(2, 'Ravi', 'Engineering', 90000.00, '2022-07-01'),
(3, 'Kiran', 'Engineering', 70000.00, '2019-11-23'),
(4, 'Meera', 'Sales', 50000.00, '2020-01-10'),
(5, 'Sunil', 'Sales', 55000.00, '2019-04-02'),
(6, 'Divya', 'HR', 45000.00, '2023-02-05');`,
      },
      {
        id: "tc-02",
        visible: true,
        seedSql: `INSERT INTO employees (id, name, department, salary, hire_date) VALUES
(1, 'Lata', 'Support', 10000.00, '2022-01-01'),
(2, 'Manoj', 'Support', 10000.00, '2022-02-01'),
(3, 'Nisha', 'Support', 10001.00, '2022-03-01');`,
      },
      {
        id: "tc-03",
        visible: false,
        seedSql: `INSERT INTO employees (id, name, department, salary, hire_date) VALUES
(1, 'Omar', 'Finance', 61000.50, '2018-05-05'),
(2, 'Pia', 'Finance', 62000.25, '2019-06-06'),
(3, 'Qadir', 'Legal', 75000.00, '2017-07-07'),
(4, 'Rhea', 'Finance', 63000.75, '2020-08-08');`,
      },
      {
        id: "tc-04",
        visible: false,
        seedSql: `INSERT INTO employees (id, name, department, salary, hire_date) VALUES
(1, 'Sara', 'Design', 40000.00, '2021-01-01');`,
      },
    ],
  },
  {
    judgeQuestionId: "above-category-average",
    title: "Products priced above their category average",
    topic: "subqueries",
    difficultyLevel: "medium",
    marks: 20,
    tags: ["correlated-subquery", "avg", "where"],
    description: `<p>The <code>products</code> table lists what a shop sells.</p>
<pre>products(id, name, category, price)</pre>
<p>Find every product whose price is <strong>strictly higher than the average price of its own category</strong>. Return <code>name</code>, <code>category</code> and <code>price</code>.</p>
<p>Order by category, then by price (highest first), then by name.</p>`,
    constraints: ["Compare each product with the average of its own category, not of all products.", "A product priced exactly at the average is not included."],
    hints: ["You need the average price for one category at a time.", "A subquery in WHERE can refer to the row of the outer query."],
    editorial: `<p>A <strong>correlated subquery</strong> computes the average price of the category of the current row:</p>
<pre>WHERE p.price &gt; (SELECT AVG(p2.price) FROM products p2 WHERE p2.category = p.category)</pre>
<p>A category with a single product never has a product above its own average, so it returns nothing.</p>`,
    schemaSql: `CREATE TABLE products (
  id INT PRIMARY KEY,
  name VARCHAR(50) NOT NULL,
  category VARCHAR(30) NOT NULL,
  price DECIMAL(10,2) NOT NULL
);`,
    solutionSql:
      "SELECT p.name, p.category, p.price FROM products p WHERE p.price > (SELECT AVG(p2.price) FROM products p2 WHERE p2.category = p.category) ORDER BY p.category, p.price DESC, p.name;",
    testcases: [
      {
        id: "tc-01",
        visible: true,
        seedSql: `INSERT INTO products (id, name, category, price) VALUES
(1, 'Phone', 'Electronics', 30000.00),
(2, 'Laptop', 'Electronics', 60000.00),
(3, 'Cable', 'Electronics', 500.00),
(4, 'Novel', 'Books', 300.00),
(5, 'Atlas', 'Books', 700.00),
(6, 'Rice', 'Grocery', 80.00);`,
      },
      {
        id: "tc-02",
        visible: true,
        seedSql: `INSERT INTO products (id, name, category, price) VALUES
(1, 'Puzzle', 'Toys', 10.00),
(2, 'Robot', 'Toys', 20.00),
(3, 'Kite', 'Toys', 30.00);`,
      },
      {
        id: "tc-03",
        visible: false,
        seedSql: `INSERT INTO products (id, name, category, price) VALUES
(1, 'Desk', 'Furniture', 9000.00),
(2, 'Chair', 'Furniture', 4000.00),
(3, 'Shelf', 'Furniture', 4000.00),
(4, 'Sofa', 'Furniture', 22000.00),
(5, 'Pen', 'Stationery', 10.00),
(6, 'Ink', 'Stationery', 10.00);`,
      },
      {
        id: "tc-04",
        visible: false,
        seedSql: `INSERT INTO products (id, name, category, price) VALUES
(1, 'Tea', 'Grocery', 250.00),
(2, 'Coffee', 'Grocery', 250.00),
(3, 'Saffron', 'Grocery', 2500.00),
(4, 'Salt', 'Grocery', 20.00),
(5, 'Lamp', 'Home', 800.50),
(6, 'Mat', 'Home', 800.50);`,
      },
    ],
  },
  {
    judgeQuestionId: "top-two-earners-per-department",
    title: "Top two earners per department",
    topic: "window-functions",
    difficultyLevel: "hard",
    marks: 30,
    tags: ["dense-rank", "partition-by", "window"],
    description: `<p>For each department, find the employees whose salary is among the <strong>two highest salaries</strong> of that department.</p>
<pre>employees(id, name, department, salary)</pre>
<p>Rank salaries inside each department with <code>DENSE_RANK()</code>, highest salary first, so that employees who earn the same share a rank and no rank is skipped. Return <code>department</code>, <code>name</code>, <code>salary</code> and <code>salary_rank</code> for every employee with a rank of 1 or 2.</p>
<p>Order by department, then rank, then name.</p>`,
    constraints: ["Employees with the same salary have the same rank, so a department can return more than two rows.", "Return the columns in the order department, name, salary, salary_rank."],
    hints: ["PARTITION BY restarts the ranking for each department.", "A window function cannot be used in WHERE. Compute the rank in a subquery or a CTE, then filter it."],
    editorial: `<p>Compute the rank with <code>DENSE_RANK() OVER (PARTITION BY department ORDER BY salary DESC)</code> in a derived table, then keep the rows where <code>salary_rank &lt;= 2</code>.</p>
<p><code>DENSE_RANK</code> gives equal salaries the same rank and does not leave gaps, so two people tied for first place are both rank 1 and the next salary is rank 2. <code>RANK</code> or <code>ROW_NUMBER</code> would give different answers.</p>`,
    schemaSql: `CREATE TABLE employees (
  id INT PRIMARY KEY,
  name VARCHAR(50) NOT NULL,
  department VARCHAR(30) NOT NULL,
  salary DECIMAL(10,2) NOT NULL
);`,
    solutionSql:
      "SELECT department, name, salary, salary_rank FROM (SELECT department, name, salary, DENSE_RANK() OVER (PARTITION BY department ORDER BY salary DESC) AS salary_rank FROM employees) ranked WHERE salary_rank <= 2 ORDER BY department, salary_rank, name;",
    testcases: [
      {
        id: "tc-01",
        visible: true,
        seedSql: `INSERT INTO employees (id, name, department, salary) VALUES
(1, 'Asha', 'Engineering', 90000.00),
(2, 'Ravi', 'Engineering', 85000.00),
(3, 'Meera', 'Engineering', 85000.00),
(4, 'Kiran', 'Engineering', 70000.00),
(5, 'Divya', 'HR', 60000.00),
(6, 'Om', 'HR', 55000.00),
(7, 'Sana', 'HR', 50000.00);`,
      },
      {
        id: "tc-02",
        visible: true,
        seedSql: `INSERT INTO employees (id, name, department, salary) VALUES
(1, 'Tej', 'Legal', 72000.00),
(2, 'Uma', 'Finance', 66000.00),
(3, 'Vani', 'Finance', 66000.00);`,
      },
      {
        id: "tc-03",
        visible: false,
        seedSql: `INSERT INTO employees (id, name, department, salary) VALUES
(1, 'Wasim', 'Support', 30000.00),
(2, 'Xena', 'Support', 30000.00),
(3, 'Yash', 'Support', 30000.00),
(4, 'Zara', 'Support', 30000.00);`,
      },
      {
        id: "tc-04",
        visible: false,
        seedSql: `INSERT INTO employees (id, name, department, salary) VALUES
(1, 'Abel', 'Sales', 50000.00),
(2, 'Bina', 'Sales', 48000.00),
(3, 'Carl', 'Sales', 47000.00),
(4, 'Dina', 'Sales', 50000.00),
(5, 'Evan', 'Design', 52000.00),
(6, 'Fay', 'Design', 51000.00),
(7, 'Gus', 'Design', 51000.00),
(8, 'Hema', 'Design', 49000.00);`,
      },
    ],
  },
];
