import { NextRequest, NextResponse } from 'next/server'
import { currentUser } from '@clerk/nextjs/server'
import clientPromise, { DB_NAME, COLLECTIONS } from '@/lib/mongodb'

const COLLECTION_NAME = COLLECTIONS.EMPLOYEES

// GET - Fetch employees with pagination, or single by email
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams

    // Check for referer=all to bypass auth and return specific fields
    if (searchParams.get('referer') === 'all') {
      if (!DB_NAME) {
        return NextResponse.json({ error: "Database configuration error" }, { status: 500 });
      }

      const client = await clientPromise
      const db = client.db(DB_NAME)
      const collection = db.collection(COLLECTION_NAME)

      const employees = await collection.find({}).project({
        _id: 1,
        employeeId: 1,
        name: 1,
        email: 1,
        phoneNumber: 1,
        bankDetails: 1,
        location: 1,
        position: 1,
        department: 1,
        role: 1,
        employmentType: 1,
        isActive: 1,
        gender: 1,
        dateOfBirth: 1,
        address: 1,
        pinCode: 1,
        motherName: 1,
        fatherName: 1,
        dateOfJoining: 1,
        aadharCardNumber: 1,
        panCard: 1,
        pfUANNumber: 1,
        pfNominee: 1,
        esiNumber: 1,
        esiNominee: 1,
        reportingManager: 1,
        highestQualification: 1,
        specialization: 1,
        yearsInSpecialization: 1,
        yearsOfExperience: 1,
        universityName: 1,
        references: 1,
        maritalStatus: 1,
        dateOfWedding: 1,
        spouseName: 1,
        spouseDOB: 1,
        childrenDetails: 1,
        currentProject: 1,
        createdAt: 1,
        updatedAt: 1
      }).toArray()

      return NextResponse.json(employees)
    }

    const user = await currentUser()
    if (!user || !user.emailAddresses || user.emailAddresses.length === 0) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    if (!DB_NAME) {
      return NextResponse.json(
        { error: "User company database not found" },
        { status: 404 }
      );
    }

    const client = await clientPromise
    const db = client.db(DB_NAME)
    const collection = db.collection(COLLECTION_NAME)

    // Optional: fetch by email (case-insensitive exact match)
    const email = searchParams.get('email')
    if (email) {
      const employee = await collection.findOne({
        email: { $regex: new RegExp(`^${email}$`, 'i') },
      })

      if (!employee) {
        return NextResponse.json({ employee: null })
      }

      return NextResponse.json({
        employee: {
          ...employee,
          _id: employee._id.toString(),
        },
      })
    }

    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '10')
    const skip = (page - 1) * limit

    // Get total count for pagination
    const total = await collection.countDocuments()

    // Fetch employees with pagination
    const employees = await collection
      .find({})
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .toArray()

    return NextResponse.json({
      employees: employees.map((emp) => ({
        ...emp,
        _id: emp._id.toString(),
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    })
  } catch (error) {
    console.error('Error fetching employees:', error)
    return NextResponse.json(
      { error: 'Failed to fetch employees' },
      { status: 500 }
    )
  }
}

// POST - Create a new employee
export async function POST(request: NextRequest) {
  try {
    const user = await currentUser()
    if (!user || !user.emailAddresses || user.emailAddresses.length === 0) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await request.json()
    const {
      employeeId,
      name,
      email,
      phoneNumber,
      bankDetails,
      location,
      position,
      department,
      role,
      employmentType,
      isActive,
      gender,
      dateOfBirth,
      address,
      pinCode,
      motherName,
      fatherName,
      dateOfJoining,
      aadharCardNumber,
      panCard,
      pfUANNumber,
      pfNominee,
      esiNumber,
      esiNominee,
      reportingManager,
      highestQualification,
      specialization,
      yearsInSpecialization,
      yearsOfExperience,
      universityName,
      references,
      maritalStatus,
      dateOfWedding,
      spouseName,
      spouseDOB,
      childrenDetails,
      currentProject,
    } = body

    // Validation
    if (!employeeId || !name || !phoneNumber || !location) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }


    if (!DB_NAME) {
      return NextResponse.json(
        { error: "User company database not found" },
        { status: 404 }
      );
    }

    const client = await clientPromise
    const db = client.db(DB_NAME)
    const collection = db.collection(COLLECTION_NAME)

    // Check if employee ID already exists
    const existingEmployee = await collection.findOne({ employeeId })
    if (existingEmployee) {
      return NextResponse.json(
        { error: 'Employee ID already exists' },
        { status: 400 }
      )
    }

    const newEmployee = {
      employeeId,
      name,
      email: email || '',
      phoneNumber,
      bankDetails: bankDetails || {
        accountNumber: '',
        ifscCode: '',
        bankName: '',
        accountHolderName: '',
      },
      location,
      position: position || undefined,
      department: department || undefined,
      role: role || undefined,
      employmentType: employmentType || undefined,
      isActive: isActive !== undefined ? isActive : true,
      gender: gender || undefined,
      dateOfBirth: dateOfBirth || undefined,
      address: address || '',
      pinCode: pinCode || '',
      motherName: motherName || '',
      fatherName: fatherName || '',
      dateOfJoining: dateOfJoining || undefined,
      aadharCardNumber: aadharCardNumber || undefined,
      panCard: panCard || undefined,
      pfUANNumber: pfUANNumber || undefined,
      pfNominee: pfNominee || undefined,
      esiNumber: esiNumber || undefined,
      esiNominee: esiNominee || undefined,
      reportingManager: reportingManager || undefined,
      highestQualification: highestQualification || undefined,
      specialization: specialization || undefined,
      yearsInSpecialization: yearsInSpecialization || undefined,
      yearsOfExperience: yearsOfExperience || undefined,
      universityName: universityName || undefined,
      references: references || undefined,
      maritalStatus: maritalStatus || undefined,
      dateOfWedding: dateOfWedding || undefined,
      spouseName: spouseName || undefined,
      spouseDOB: spouseDOB || undefined,
      childrenDetails: childrenDetails || undefined,
      currentProject: currentProject || undefined,
      createdAt: new Date(),
      updatedAt: new Date(),
    }

    const result = await collection.insertOne(newEmployee)

    return NextResponse.json(
      {
        ...newEmployee,
        _id: result.insertedId.toString(),
      },
      { status: 201 }
    )
  } catch (error) {
    console.error('Error creating employee:', error)
    return NextResponse.json(
      { error: 'Failed to create employee' },
      { status: 500 }
    )
  }
}

