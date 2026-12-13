CREATE USER IF NOT EXISTS 'capture'@'%' IDENTIFIED BY 'disposable-capture';
GRANT REPLICATION SLAVE, REPLICATION CLIENT, SHOW DATABASES, RELOAD ON *.* TO 'capture'@'%';
GRANT SELECT, LOCK TABLES ON toolshop.* TO 'capture'@'%';

-- A separate sample downstream system. It cannot change the shop.
CREATE DATABASE IF NOT EXISTS packing;
CREATE TABLE IF NOT EXISTS packing.lines (
  line_id CHAR(26) PRIMARY KEY,
  invoice_id CHAR(26) NOT NULL,
  product_id CHAR(26) NOT NULL,
  units BIGINT UNSIGNED NOT NULL,
  deliveries INT UNSIGNED NOT NULL DEFAULT 1
);
CREATE USER IF NOT EXISTS 'packer'@'%' IDENTIFIED BY 'disposable-packer';
GRANT INSERT, SELECT, UPDATE ON packing.lines TO 'packer'@'%';
GRANT SELECT ON packing.lines TO 'qa_reader'@'%';
