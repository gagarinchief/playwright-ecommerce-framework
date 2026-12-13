-- Local-only credentials for the disposable Compose network.
CREATE USER IF NOT EXISTS 'qa_reader'@'%' IDENTIFIED BY 'disposable-reader';
GRANT SELECT ON toolshop.carts TO 'qa_reader'@'%';
GRANT SELECT ON toolshop.cart_items TO 'qa_reader'@'%';
GRANT SELECT ON toolshop.invoices TO 'qa_reader'@'%';
GRANT SELECT ON toolshop.invoice_items TO 'qa_reader'@'%';
GRANT SELECT ON toolshop.products TO 'qa_reader'@'%';
