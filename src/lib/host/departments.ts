/**
 * Colleges, then faculties or schools, then departments, for the schools we have
 * checked. The Host sign-up shows these as three menus. A school missing here, or a
 * department missing from a list, falls back to typing it in.
 *
 * Sources (December 2026): KNUST knust.edu.gh/academics/departments-programmes/departments,
 * University of Ghana ug.edu.gh/congregation/july/units-under-colleges, UCC department
 * lists grouped under its five colleges.
 */
export type SchoolCollege = { name: string; faculties: { name: string; departments: string[] }[] };

export const SCHOOL_STRUCTURE: Record<string, SchoolCollege[]> = {
  "knust.edu.gh": [
    {
      "name": "College of Agriculture and Natural Resources",
      "faculties": [
        {
          "name": "Faculty of Agriculture",
          "departments": [
            "Department of Agricultural Economics, Agribusiness and Extension",
            "Department of Animal Science",
            "Department of Horticulture",
            "Department of Crop and Soil Science"
          ]
        },
        {
          "name": "Faculty of Renewable Natural Resources",
          "departments": [
            "Department of Agroforestry",
            "Department of Fisheries and Watershed Management",
            "Department of Silviculture and Forest Management",
            "Department of Wildlife and Range Management",
            "Department of Wood Science and Technology",
            "Department of Forest Resources Technology"
          ]
        }
      ]
    },
    {
      "name": "College of Art and Built Environment",
      "faculties": [
        {
          "name": "Faculty of Art",
          "departments": [
            "Department of Communication Design",
            "Department of Painting and Sculpture",
            "Department of Indigenous Art and Technology",
            "Department of Industrial Art",
            "Department of Publishing Studies"
          ]
        },
        {
          "name": "Faculty of Built Environment",
          "departments": [
            "Department of Architecture",
            "Department of Construction Technology and Management",
            "Department of Land Economy",
            "Department of Planning"
          ]
        },
        {
          "name": "Faculty of Educational Studies",
          "departments": [
            "Department of Educational Innovations in Science and Technology",
            "Department of Teacher Education"
          ]
        }
      ]
    },
    {
      "name": "College of Humanities and Social Sciences",
      "faculties": [
        {
          "name": "Faculty of Law",
          "departments": [
            "Department of Commercial Law",
            "Department of Private Law",
            "Department of Public Law"
          ]
        },
        {
          "name": "Faculty of Social Sciences",
          "departments": [
            "Department of Economics",
            "Department of English",
            "Department of Geography and Rural Development",
            "Department of History and Political Studies",
            "Department of Modern Languages",
            "Department of Sociology and Social Work",
            "Department of Religious Studies"
          ]
        },
        {
          "name": "School of Business",
          "departments": [
            "Department of Accounting and Finance",
            "Department of Supply Chain and Information Systems",
            "Department of Human Resource and Organisational Development",
            "Department of Marketing and Corporate Strategy",
            "Department of Hospitality and Tourism Studies"
          ]
        }
      ]
    },
    {
      "name": "College of Engineering",
      "faculties": [
        {
          "name": "Faculty of Civil and Geo-Engineering",
          "departments": [
            "Department of Civil Engineering",
            "Department of Geological Engineering",
            "Department of Geomatic Engineering",
            "Department of Petroleum Engineering"
          ]
        },
        {
          "name": "Faculty of Mechanical and Chemical Engineering",
          "departments": [
            "Department of Agricultural and Biosystems Engineering",
            "Department of Chemical Engineering",
            "Department of Materials Engineering",
            "Department of Mechanical Engineering"
          ]
        },
        {
          "name": "Faculty of Electrical and Computer Engineering",
          "departments": [
            "Department of Computer Engineering",
            "Department of Electrical and Electronic Engineering",
            "Department of Telecommunications Engineering"
          ]
        }
      ]
    },
    {
      "name": "College of Health Sciences",
      "faculties": [
        {
          "name": "Faculty of Allied Health Sciences",
          "departments": [
            "Department of Nursing",
            "Department of Sports and Exercise Science",
            "Department of Medical Diagnostics"
          ]
        },
        {
          "name": "School of Medicine and Dentistry",
          "departments": [
            "Department of Anaesthesiology and Intensive Care",
            "Department of Anatomy",
            "Department of Behavioural Sciences",
            "Department of Child Health",
            "Department of Clinical Microbiology",
            "Department of Community Health",
            "Department of Eye, Ear, Nose and Throat",
            "Department of Medicine",
            "Department of Molecular Medicine",
            "Department of Obstetrics and Gynaecology",
            "Department of Pathology",
            "Department of Physiology",
            "Department of Radiology",
            "Department of Surgery",
            "Department of Adult Oral Health",
            "Department of Basic Oral Health",
            "Department of Community Dentistry",
            "Department of Oral Health and Orthodontics",
            "Department of Oral and Maxillofacial Science"
          ]
        },
        {
          "name": "Faculty of Pharmacy and Pharmaceutical Sciences",
          "departments": [
            "Department of Herbal Medicine",
            "Department of Pharmaceutics",
            "Department of Pharmacology",
            "Department of Pharmacognosy",
            "Department of Pharmaceutical Chemistry",
            "Department of Pharmacy Practice"
          ]
        },
        {
          "name": "School of Public Health",
          "departments": [
            "Department of Epidemiology and Biostatistics",
            "Department of Global and International Health",
            "Department of Health Policy, Management and Economics",
            "Department of Health Promotion, Education and Disability",
            "Department of Occupational and Environmental Health",
            "Department of Population, Family and Reproductive Health"
          ]
        },
        {
          "name": "School of Veterinary Medicine",
          "departments": [
            "Department of Veterinary Clinical Studies",
            "Department of Veterinary Anatomy and Physiology",
            "Department of Veterinary Pathobiology",
            "Department of Veterinary Pharmacology and Toxicology",
            "Department of Veterinary Public Health and Epidemiology"
          ]
        }
      ]
    },
    {
      "name": "College of Science",
      "faculties": [
        {
          "name": "Faculty of Biosciences",
          "departments": [
            "Department of Biochemistry and Biotechnology",
            "Department of Environmental Science",
            "Department of Food Science and Technology",
            "Department of Optometry and Visual Science",
            "Department of Theoretical and Applied Biology"
          ]
        },
        {
          "name": "Faculty of Physical and Computational Sciences",
          "departments": [
            "Department of Chemistry",
            "Department of Computer Science",
            "Department of Mathematics",
            "Department of Physics",
            "Department of Statistics and Actuarial Science",
            "Department of Meteorology and Climate Science"
          ]
        }
      ]
    }
  ],
  "ug.edu.gh": [
    {
      "name": "College of Basic and Applied Sciences",
      "faculties": [
        {
          "name": "School of Physical and Mathematical Sciences",
          "departments": [
            "Department of Physics",
            "Department of Mathematics",
            "Department of Statistics",
            "Department of Chemistry",
            "Department of Computer Science",
            "Department of Earth Science"
          ]
        },
        {
          "name": "School of Biological Sciences",
          "departments": [
            "Department of Plant and Environmental Biology",
            "Department of Animal Biology and Conservation Science",
            "Department of Marine and Fisheries Sciences",
            "Department of Biochemistry, Cell and Molecular Biology",
            "Department of Nutrition and Food Science"
          ]
        },
        {
          "name": "School of Agriculture",
          "departments": [
            "Department of Crop Science",
            "Department of Soil Science",
            "Department of Animal Science",
            "Department of Family and Consumer Sciences",
            "Department of Agricultural Economics and Agribusiness",
            "Department of Agricultural Extension"
          ]
        },
        {
          "name": "School of Engineering Sciences",
          "departments": [
            "Department of Computer Engineering",
            "Department of Materials Science and Engineering",
            "Department of Biomedical Engineering",
            "Department of Agricultural Engineering",
            "Department of Food Process Engineering"
          ]
        }
      ]
    },
    {
      "name": "College of Health Sciences",
      "faculties": [
        {
          "name": "School of Medicine and Dentistry",
          "departments": [
            "Department of Anaesthesia",
            "Department of Child Health",
            "Department of Psychiatry",
            "Department of Radiology",
            "Department of Surgery",
            "Department of Obstetrics and Gynaecology",
            "Department of Medicine and Therapeutics",
            "Department of Oral Pathology and Medicine",
            "Department of Biomaterial Sciences",
            "Department of Oral and Maxillofacial Surgery",
            "Department of Oral Biology",
            "Department of Restorative Dentistry",
            "Department of Preventive and Community Dentistry",
            "Department of Orthodontics and Paedodontics"
          ]
        },
        {
          "name": "School of Public Health",
          "departments": [
            "Department of Health Policy, Planning and Management",
            "Department of Epidemiology and Disease Control",
            "Department of Population, Family and Reproductive Health",
            "Department of Community Health",
            "Department of Biological, Environmental and Occupational Health",
            "Department of Social and Behavioural Sciences",
            "Department of Biostatistics"
          ]
        },
        {
          "name": "School of Nursing and Midwifery",
          "departments": [
            "Department of Adult Health",
            "Department of Community Health Nursing",
            "Department of Maternal and Child Health",
            "Department of Research, Education and Administration",
            "Department of Mental Health"
          ]
        },
        {
          "name": "School of Pharmacy",
          "departments": [
            "Department of Pharmaceutical Chemistry",
            "Department of Pharmacy Practice and Clinical Pharmacy",
            "Department of Pharmaceutics and Microbiology",
            "Department of Pharmacognosy and Herbal Medicine",
            "Department of Pharmacology and Toxicology"
          ]
        },
        {
          "name": "School of Biomedical and Allied Health Sciences",
          "departments": [
            "Department of Physiotherapy",
            "Department of Occupational Therapy",
            "Department of Radiography",
            "Department of Medical Laboratory Sciences",
            "Department of Nutrition and Dietetics",
            "Department of Anatomy",
            "Department of Physiology",
            "Department of Medical Biochemistry",
            "Department of Pathology",
            "Department of Medical Microbiology",
            "Department of Haematology",
            "Department of Chemical Pathology",
            "Department of Audiology, Speech and Language"
          ]
        }
      ]
    },
    {
      "name": "College of Humanities",
      "faculties": [
        {
          "name": "Business School",
          "departments": [
            "Department of Accounting",
            "Department of Finance",
            "Department of Marketing",
            "Department of Public Administration and Health Services Management",
            "Department of Operations and Management Information Systems",
            "Department of Organisation and Human Resource Management"
          ]
        },
        {
          "name": "School of Arts",
          "departments": [
            "Department of Study of Religions",
            "Department of Philosophy and Classics",
            "Department of History",
            "Department of Archaeology and Heritage Studies"
          ]
        },
        {
          "name": "School of Languages",
          "departments": [
            "Department of English",
            "Department of French",
            "Department of Modern Languages",
            "Department of Linguistics"
          ]
        },
        {
          "name": "School of Social Sciences",
          "departments": [
            "Department of Economics",
            "Department of Political Science",
            "Department of Sociology",
            "Department of Geography and Resource Development",
            "Department of Social Work",
            "Department of Psychology"
          ]
        },
        {
          "name": "School of Performing Arts",
          "departments": [
            "Department of Dance Studies",
            "Department of Theatre Arts",
            "Department of Music"
          ]
        }
      ]
    },
    {
      "name": "College of Education",
      "faculties": [
        {
          "name": "School of Information and Communication Studies",
          "departments": [
            "Department of Information Studies",
            "Department of Communication Studies"
          ]
        },
        {
          "name": "School of Education and Leadership",
          "departments": [
            "Department of Educational Studies and Leadership",
            "Department of Physical Education and Sports Studies",
            "Department of Teacher Education"
          ]
        },
        {
          "name": "School of Continuing and Distance Education",
          "departments": [
            "Department of Distance Education",
            "Department of Adult Education and Human Resource Studies"
          ]
        }
      ]
    }
  ],
  "ucc.edu.gh": [
    {
      "name": "College of Agriculture and Natural Sciences",
      "faculties": [
        {
          "name": "School of Physical Sciences",
          "departments": [
            "Department of Physics",
            "Department of Mathematics",
            "Department of Statistics",
            "Department of Chemistry",
            "Department of Computer Science and Information Technology",
            "Department of Laboratory Technology"
          ]
        },
        {
          "name": "School of Biological Sciences",
          "departments": [
            "Department of Molecular Biology and Biotechnology",
            "Department of Fisheries and Aquatic Sciences",
            "Department of Environmental Science",
            "Department of Conservation Biology and Entomology",
            "Department of Forensic Sciences",
            "Department of Biochemistry"
          ]
        },
        {
          "name": "School of Agriculture",
          "departments": [
            "Department of Soil Science",
            "Department of Crop Science",
            "Department of Animal Science",
            "Department of Agricultural Engineering",
            "Department of Agricultural Economics and Extension"
          ]
        }
      ]
    },
    {
      "name": "College of Education Studies",
      "faculties": [
        {
          "name": "Faculty of Educational Foundations",
          "departments": [
            "Department of Basic Education",
            "Department of Education and Psychology",
            "Department of Guidance and Counselling"
          ]
        },
        {
          "name": "Faculty of Humanities and Social Sciences Education",
          "departments": [
            "Department of Arts Education",
            "Department of Business and Social Sciences Education"
          ]
        },
        {
          "name": "Faculty of Science and Technology Education",
          "departments": [
            "Department of Health, Physical Education and Recreation",
            "Department of Mathematics and ICT Education",
            "Department of Science Education",
            "Department of Vocational and Technical Education"
          ]
        }
      ]
    },
    {
      "name": "College of Humanities and Legal Studies",
      "faculties": [
        {
          "name": "Faculty of Arts",
          "departments": [
            "Department of Theatre and Film Studies",
            "Department of Religion and Human Values",
            "Department of Music and Dance",
            "Department of History",
            "Department of Ghanaian Languages and Linguistics",
            "Department of French",
            "Department of English",
            "Department of Communication Studies",
            "Department of Classics and Philosophy"
          ]
        },
        {
          "name": "Faculty of Social Sciences",
          "departments": [
            "Department of Sociology and Anthropology",
            "Department of Population and Health",
            "Department of Hospitality and Tourism Management",
            "Department of Geography and Regional Planning",
            "Department of Economics"
          ]
        },
        {
          "name": "School of Business",
          "departments": [
            "Department of Management",
            "Department of Accounting",
            "Department of Finance",
            "Department of Marketing and Supply Chain Management",
            "Department of Human Resource Management"
          ]
        },
        {
          "name": "Faculty of Law",
          "departments": [
            "Department of Law"
          ]
        }
      ]
    },
    {
      "name": "College of Health and Allied Sciences",
      "faculties": [
        {
          "name": "School of Medical Sciences",
          "departments": [
            "Department of Anaesthesia and Pain Management",
            "Department of Anatomy and Cell Biology",
            "Department of Medical Biochemistry and Molecular Biology",
            "Department of Obstetrics, Gynaecology and Fetal Medicine",
            "Department of Internal Medicine and Therapeutics",
            "Department of Chemical Pathology",
            "Department of Community Medicine",
            "Department of Medical Education and Information Technology",
            "Department of Microbiology and Immunology",
            "Department of Pharmacology",
            "Department of Paediatrics",
            "Department of Morbid Anatomy and Histopathology",
            "Department of Surgery",
            "Department of Psychological Medicine and Mental Health",
            "Department of Physiology"
          ]
        },
        {
          "name": "School of Nursing and Midwifery",
          "departments": [
            "Department of Adult Health",
            "Department of Mental Health",
            "Department of Maternal and Child Health",
            "Department of Public Health"
          ]
        },
        {
          "name": "School of Allied Health Sciences",
          "departments": [
            "Department of Sports Science",
            "Department of Biomedical Sciences",
            "Department of Physician Assistant Studies",
            "Department of Nutrition and Dietetics",
            "Department of Medical Laboratory Technology",
            "Department of Medical Imaging",
            "Department of Health Information Management",
            "Department of Optometry"
          ]
        }
      ]
    }
  ]
};

export function schoolStructure(schoolDomain: string | null | undefined) {
  if (!schoolDomain) return null;
  return SCHOOL_STRUCTURE[schoolDomain] ?? null;
}

/** Finds where a typed department sits, so older accounts open with the menus filled in. */
export function locateDepartment(schoolDomain: string | null | undefined, department: string) {
  const want = department.trim().toLowerCase();
  if (!want) return null;
  const hits: { college: string; faculty: string; department: string }[] = [];
  for (const c of schoolStructure(schoolDomain) ?? []) {
    for (const f of c.faculties) {
      const d = f.departments.find((x) => x.toLowerCase() === want);
      if (d) hits.push({ college: c.name, faculty: f.name, department: d });
    }
  }
  return hits.length === 1 ? hits[0] : null;
}
