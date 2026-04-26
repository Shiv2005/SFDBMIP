const express = require("express");
const sqlite3 = require("sqlite3").verbose();
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());

const requiredBasicFields = [
    "admission_no",
    "enrollment_no",
    "sts_no",
    "pen_no",
    "first_name",
    "middle_name",
    "last_name",
    "gender",
    "date_of_birth",
    "dob_in_words",
    "aadhaar_no",
    "blood_group",
    "nationality",
    "photo_path"
  ];
  
  const requiredPersonalFields = [
    "religion",
    "caste",
    "sub_caste",
    "social_category",
    "belongs_to_bpl",
    "bpl_card_no",
    "bhagyalakshmi_bond_no"
  ];
  
  const requiredContactFields = [
    "address",
    "village_city",
    "taluk",
    "district",
    "state",
    "pincode",
    "student_mobile",
    "email"
  ];
  
  const requiredFamilyFields = [
    "father_name",
    "father_mobile",
    "father_education",
    "father_profession",
    "father_caste",
    "mother_name",
    "mother_mobile",
    "mother_education",
    "mother_profession",
    "mother_caste",
    "guardian_name",
    "guardian_relation",
    "annual_income"
  ];

  const requiredAdmissionFields = [
    "student_id",
    "academic_year_id",
    "class_id",
    "section_id",
    "roll_number",
    "admission_date",
    "admission_type",
    "fee_receipt_no",
    "fee_amount",
    "is_confirmed"
  ];

  function validateFields(obj, requiredFields, sectionName) {
    for (let field of requiredFields) {
      if (!obj || obj[field] === undefined || obj[field] === "") {
        return `${sectionName}: ${field} is required`;
      }
    }
    return null;
  }

// Connect to SQLite DB
const path = require("path");

const dbPath = path.join(__dirname, "../database/sfdbmip.db");

const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error("DB Connection Error:", err.message);
    } else {
        console.log("Connected to SQLite database at:", dbPath);
    }
});

app.get("/tables", (req, res) => {
    db.all("SELECT name FROM sqlite_master WHERE type='table';", [], (err, rows) => {
        if (err) return res.json(err);
        res.json(rows);
    });
});

// Test API
app.get("/", (req, res) => {
    res.send("SFDBMIP Backend Running 🚀");
});

app.post("/students/full", (req, res) => {
    const { basic, personal, contact, family } = req.body;
  
    // 🔴 VALIDATION
    let error;
  
    error = validateFields(basic, requiredBasicFields, "Basic");
    if (error) return res.status(400).json({ error });
  
    error = validateFields(personal, requiredPersonalFields, "Personal");
    if (error) return res.status(400).json({ error });
  
    error = validateFields(contact, requiredContactFields, "Contact");
    if (error) return res.status(400).json({ error });
  
    error = validateFields(family, requiredFamilyFields, "Family");
    if (error) return res.status(400).json({ error });
  
    // 🔴 EXTRA VALIDATIONS
    if (!/^\d{12}$/.test(basic.aadhaar_no)) {
      return res.status(400).json({ error: "Invalid Aadhaar" });
    }
  
    if (!/^(A|B|AB|O)[+-]$/.test(basic.blood_group)) {
      return res.status(400).json({ error: "Invalid blood group" });
    }
  
    // 🔒 TRANSACTION
    // 🔒 TRANSACTION (SAFE VERSION)
db.serialize(() => {
    db.run("BEGIN TRANSACTION");
  
    // 1️⃣ StudentBasic
    const basicQuery = `
      INSERT INTO StudentBasic (
        admission_no, enrollment_no, sts_no, pen_no,
        first_name, middle_name, last_name, gender,
        date_of_birth, dob_in_words, aadhaar_no,
        blood_group, nationality, photo_path
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
  
    db.run(
      basicQuery,
      [
        basic.admission_no,
        basic.enrollment_no,
        basic.sts_no,
        basic.pen_no,
        basic.first_name,
        basic.middle_name,
        basic.last_name,
        basic.gender,
        basic.date_of_birth,
        basic.dob_in_words,
        basic.aadhaar_no,
        basic.blood_group,
        basic.nationality,
        basic.photo_path
      ],
      function (err) {
        if (err) {
          db.run("ROLLBACK");
          return res.status(500).json({ error: err.message });
        }
  
        const student_id = this.lastID;
  
        // 2️⃣ Personal
        const personalQuery = `
          INSERT INTO StudentPersonalDetails
          (student_id, religion, caste, sub_caste, social_category, belongs_to_bpl, bpl_card_no, bhagyalakshmi_bond_no)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `;
  
        db.run(
          personalQuery,
          [
            student_id,
            personal.religion,
            personal.caste,
            personal.sub_caste,
            personal.social_category,
            personal.belongs_to_bpl,
            personal.bpl_card_no,
            personal.bhagyalakshmi_bond_no
          ],
          function (err) {
            if (err) {
              db.run("ROLLBACK");
              return res.status(500).json({ error: err.message });
            }
  
            // 3️⃣ Contact
            const contactQuery = `
              INSERT INTO StudentContactDetails
              (student_id, address, village_city, taluk, district, state, pincode, student_mobile, email)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            `;
  
            db.run(
              contactQuery,
              [
                student_id,
                contact.address,
                contact.village_city,
                contact.taluk,
                contact.district,
                contact.state,
                contact.pincode,
                contact.student_mobile,
                contact.email
              ],
              function (err) {
                if (err) {
                  db.run("ROLLBACK");
                  return res.status(500).json({ error: err.message });
                }
  
                // 4️⃣ Family
                const familyQuery = `
                  INSERT INTO StudentFamilyDetails
                  (student_id, father_name, father_mobile, father_education, father_profession, father_caste,
                   mother_name, mother_mobile, mother_education, mother_profession, mother_caste,
                   guardian_name, guardian_relation, annual_income)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                `;
  
                db.run(
                  familyQuery,
                  [
                    student_id,
                    family.father_name,
                    family.father_mobile,
                    family.father_education,
                    family.father_profession,
                    family.father_caste,
                    family.mother_name,
                    family.mother_mobile,
                    family.mother_education,
                    family.mother_profession,
                    family.mother_caste,
                    family.guardian_name,
                    family.guardian_relation,
                    family.annual_income
                  ],
                  function (err) {
                    if (err) {
                      db.run("ROLLBACK");
                      return res.status(500).json({ error: err.message });
                    }
  
                    // ✅ FINAL COMMIT ONLY AFTER ALL SUCCESS
                    db.run("COMMIT");
  
                    res.json({
                      message: "Full student inserted successfully",
                      student_id
                    });
                  }
                );
              }
            );
          }
        );
      }
    );
  });
// FIX 1: Added closing }); here to close app.post("/students/full", ...)
});

app.get("/students", (req, res) => {
    db.all("SELECT * FROM StudentBasic", [], (err, rows) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json(rows);
    });
});

app.post("/admissions", (req, res) => {

  const data = req.body;

  // 🔴 VALIDATION
  for (let field of requiredAdmissionFields) {
    if (data[field] === undefined || data[field] === "") {
      return res.status(400).json({ error: `${field} is required` });
    }
  }

  const { student_id, class_id, section_id, academic_year_id } = data;

  // 🔍 FK VALIDATION
  db.get(`SELECT * FROM StudentBasic WHERE student_id = ?`, [student_id], (err, student) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!student) return res.status(400).json({ error: "Invalid student_id" });

    db.get(`SELECT * FROM ClassMaster WHERE class_id = ?`, [class_id], (err, cls) => {
      if (err) return res.status(500).json({ error: err.message });
      if (!cls) return res.status(400).json({ error: "Invalid class_id" });

      db.get(`SELECT * FROM SectionMaster WHERE section_id = ?`, [section_id], (err, sec) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!sec) return res.status(400).json({ error: "Invalid section_id" });

        db.get(`SELECT * FROM AcademicYear WHERE academic_year_id = ?`, [academic_year_id], (err, ay) => {
          if (err) return res.status(500).json({ error: err.message });
          if (!ay) return res.status(400).json({ error: "Invalid academic_year_id" });

          checkRollNumber();
        });
      });
    });
  });

  // 🔢 ROLL CHECK
  function checkRollNumber() {
    const query = `
      SELECT * FROM Admission 
      WHERE class_id=? AND section_id=? AND roll_number=? AND academic_year_id=?
    `;

    db.get(query, [data.class_id, data.section_id, data.roll_number, data.academic_year_id], (err, row) => {
      if (err) return res.status(500).json({ error: err.message });

      if (row) {
        return res.status(400).json({
          error: "Roll number already exists"
        });
      }

      proceedWithAdmission();
    });
  }

  // 🔒 FINAL INSERT FLOW
  function proceedWithAdmission() {
    db.serialize(() => {
      db.run("BEGIN TRANSACTION");
    
      const duplicateCheck = `
        SELECT * FROM Admission 
        WHERE student_id=? AND academic_year_id=?
      `;

      db.get(duplicateCheck, [data.student_id, data.academic_year_id], (err, row) => {
        if (err) {
          db.run("ROLLBACK");
          return res.status(500).json({ error: err.message });
        }

        if (row) {
          db.run("ROLLBACK");
          return res.status(400).json({
            error: "Student already admitted"
          });
        }

        const countQuery = `
          SELECT COUNT(*) as count 
          FROM Admission 
          WHERE class_id=? AND section_id=? AND academic_year_id=?
        `;

        db.get(countQuery, [data.class_id, data.section_id, data.academic_year_id], (err, result) => {
          if (err) {
            db.run("ROLLBACK");
            return res.status(500).json({ error: err.message });
          }

          const capacityQuery = `
            SELECT max_capacity FROM SectionMaster WHERE section_id=?
          `;

          db.get(capacityQuery, [data.section_id], (err, section) => {
            if (!section) {
                db.run("ROLLBACK");
                return res.status(400).json({ error: "Invalid section capacity" });
              }
              
              if (result.count >= section.max_capacity) {
                db.run("ROLLBACK");
                return res.status(400).json({
                  error: "Section is full"
                });
              }

            const insertQuery = `
              INSERT INTO Admission (
                student_id, academic_year_id, class_id, section_id,
                roll_number, admission_date, admission_type,
                fee_receipt_no, fee_amount, is_confirmed
              )
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `;

            db.run(insertQuery, [
              data.student_id,
              data.academic_year_id,
              data.class_id,
              data.section_id,
              data.roll_number,
              data.admission_date,
              data.admission_type,
              data.fee_receipt_no,
              data.fee_amount,
              data.is_confirmed
            ], function (err) {
              if (err) {
                db.run("ROLLBACK");
                return res.status(500).json({ error: err.message });
              }

              db.run("COMMIT");

              res.json({
                message: "Admission successful",
                admission_id: this.lastID
              });
            });
          });
        });
      });
    // FIX 2: Added ); here to properly close db.serialize(...)
    });
  }
// FIX 3: Added }); here to properly close app.post("/admissions", ...)
});

// FIX 4: All GET routes moved to top level (were incorrectly nested inside app.post("/admissions"))
app.get("/admissions", (req, res) => {
  const { academic_year_id, class_id, section_id } = req.query;

  let where = [];
  let params = [];

  if (academic_year_id) {
    where.push("a.academic_year_id = ?");
    params.push(academic_year_id);
  }
  if (class_id) {
    where.push("a.class_id = ?");
    params.push(class_id);
  }
  if (section_id) {
    where.push("a.section_id = ?");
    params.push(section_id);
  }

  const whereClause = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const query = `
    SELECT 
      a.admission_id,
      a.roll_number,
      a.admission_date,
      a.admission_type,
      a.fee_amount,
      s.student_id,
      s.first_name || ' ' || s.last_name AS student_name,
      c.class_name,
      sec.section_name,
      ay.year_name
    FROM Admission a
    JOIN StudentBasic s ON a.student_id = s.student_id
    JOIN ClassMaster c ON a.class_id = c.class_id
    JOIN SectionMaster sec ON a.section_id = sec.section_id
    JOIN AcademicYear ay ON a.academic_year_id = ay.academic_year_id
    ${whereClause}
    ORDER BY a.roll_number ASC
  `;

  db.all(query, params, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.get("/admissions/:id", (req, res) => {
  const id = req.params.id;

  const query = `
    SELECT 
      a.*, 
      s.*, 
      c.class_name, 
      sec.section_name, 
      ay.year_name
    FROM Admission a
    JOIN StudentBasic s ON a.student_id = s.student_id
    JOIN ClassMaster c ON a.class_id = c.class_id
    JOIN SectionMaster sec ON a.section_id = sec.section_id
    JOIN AcademicYear ay ON a.academic_year_id = ay.academic_year_id
    WHERE a.admission_id = ?
  `;

  db.get(query, [id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(row);
  });
});

app.get("/sections/capacity", (req, res) => {
  const { academic_year_id, class_id } = req.query;

  const query = `
    SELECT 
      sec.section_id,
      sec.section_name,
      sec.max_capacity,
      COUNT(a.admission_id) AS current_count,
      (sec.max_capacity - COUNT(a.admission_id)) AS seats_left
    FROM SectionMaster sec
    LEFT JOIN Admission a 
      ON sec.section_id = a.section_id 
      AND a.academic_year_id = ?
      AND a.class_id = ?
    WHERE sec.class_id = ?
    GROUP BY sec.section_id
  `;

  db.all(query, [academic_year_id, class_id, class_id], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.get("/students/unassigned", (req, res) => {
  const { academic_year_id } = req.query;

  const query = `
    SELECT * FROM StudentBasic s
    WHERE s.student_id NOT IN (
      SELECT student_id FROM Admission WHERE academic_year_id = ?
    )
  `;

  db.all(query, [academic_year_id], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// Start server
app.listen(5000, () => {
    console.log("Server running on http://localhost:5000");
});