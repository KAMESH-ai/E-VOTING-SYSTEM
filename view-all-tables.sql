USE evoting_system;

-- Print all table/view values with a heading before each object.
DROP PROCEDURE IF EXISTS show_all_table_data;

DELIMITER $$
CREATE PROCEDURE show_all_table_data()
BEGIN
	DECLARE done INT DEFAULT 0;
	DECLARE v_table_name VARCHAR(255);
	DECLARE cur CURSOR FOR
		SELECT table_name
		FROM information_schema.tables
		WHERE table_schema = DATABASE()
		ORDER BY table_name;
	DECLARE CONTINUE HANDLER FOR NOT FOUND SET done = 1;

	OPEN cur;

	read_loop: LOOP
		FETCH cur INTO v_table_name;
		IF done = 1 THEN
			LEAVE read_loop;
		END IF;

		SELECT CONCAT('===== ', v_table_name, ' =====') AS section;

		SET @sql = CONCAT('SELECT * FROM `', REPLACE(v_table_name, '`', '``'), '`');
		PREPARE stmt FROM @sql;
		EXECUTE stmt;
		DEALLOCATE PREPARE stmt;
	END LOOP;

	CLOSE cur;
END$$
DELIMITER ;

CALL show_all_table_data();
DROP PROCEDURE IF EXISTS show_all_table_data;
