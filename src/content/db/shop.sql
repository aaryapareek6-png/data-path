-- The practice database: a small online shop.
CREATE TABLE customers (
  id INTEGER PRIMARY KEY,
  name TEXT,
  city TEXT,
  age INTEGER,
  joined_year INTEGER
);

CREATE TABLE products (
  id INTEGER PRIMARY KEY,
  name TEXT,
  category TEXT,
  price REAL,
  stock INTEGER
);

CREATE TABLE orders (
  id INTEGER PRIMARY KEY,
  customer_id INTEGER,
  product_id INTEGER,
  quantity INTEGER,
  order_date TEXT
);

INSERT INTO customers VALUES
  (1, 'Emma', 'Amsterdam', 22, 2023),
  (2, 'Liam', 'Rotterdam', 35, 2022),
  (3, 'Sofia', 'Amsterdam', 28, 2024),
  (4, 'Noah', 'Utrecht', 19, 2024),
  (5, 'Mia', 'Rotterdam', 41, 2021),
  (6, 'Lucas', 'Maastricht', 24, 2023),
  (7, 'Zara', 'Amsterdam', 31, 2022),
  (8, 'Daan', 'Utrecht', 27, 2024),
  (9, 'Priya', 'Maastricht', 21, 2024),
  (10, 'Omar', 'Eindhoven', 38, 2023);

INSERT INTO products VALUES
  (1, 'Wireless Mouse', 'Electronics', 25.0, 40),
  (2, 'Headphones', 'Electronics', 60.0, 15),
  (3, 'USB Cable', 'Electronics', 8.0, 120),
  (4, 'Notebook', 'Stationery', 3.5, 200),
  (5, 'Pen Set', 'Stationery', 6.0, 150),
  (6, 'Backpack', 'Bags', 45.0, 30),
  (7, 'Water Bottle', 'Kitchen', 12.0, 80),
  (8, 'Coffee Mug', 'Kitchen', 9.0, 60),
  (9, 'Desk Lamp', 'Home', 30.0, 25),
  (10, 'Phone Case', 'Electronics', 15.0, 0),
  (11, 'Laptop Stand', 'Electronics', 35.0, 10),
  (12, 'Yoga Mat', 'Sports', 20.0, 18);

INSERT INTO orders VALUES
  (1, 1, 1, 1, '2024-01-05'),
  (2, 1, 4, 3, '2024-01-05'),
  (3, 2, 2, 1, '2024-01-12'),
  (4, 3, 7, 2, '2024-02-02'),
  (5, 4, 3, 2, '2024-02-10'),
  (6, 5, 6, 1, '2024-02-15'),
  (7, 2, 8, 4, '2024-03-01'),
  (8, 6, 4, 5, '2024-03-03'),
  (9, 7, 2, 1, '2024-03-09'),
  (10, 3, 9, 1, '2024-03-20'),
  (11, 8, 5, 2, '2024-04-01'),
  (12, 9, 11, 1, '2024-04-08'),
  (13, 1, 10, 1, '2024-04-15'),
  (14, 5, 1, 2, '2024-04-22'),
  (15, 6, 7, 1, '2024-05-02'),
  (16, 7, 3, 3, '2024-05-10'),
  (17, 9, 4, 10, '2024-05-18'),
  (18, 4, 8, 1, '2024-05-25'),
  (19, 2, 6, 1, '2024-06-01'),
  (20, 8, 2, 1, '2024-06-07');
