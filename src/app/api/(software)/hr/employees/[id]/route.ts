import { NextRequest, NextResponse } from 'next/server'
import { currentUser } from '@clerk/nextjs/server'
import { ObjectId } from 'mongodb'
import clientPromise, { DB_NAME, COLLECTIONS } from '@/lib/mongodb'

const COLLECTION_NAME = COLLECTIONS.EMPLOYEES

// GET - Fetch a single employee
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await currentUser()
    if (!user || !user.emailAddresses || user.emailAddresses.length === 0) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const { id } = await params

    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'Invalid employee ID' }, { status: 400 })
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

    const employee = await collection.findOne({ _id: new ObjectId(id) })

    if (!employee) {
      return NextResponse.json({ error: 'Employee not found' }, { status: 404 })
    }

    return NextResponse.json({
      ...employee,
      _id: employee._id.toString(),
    })
  } catch (error) {
    console.error('Error fetching employee:', error)
    return NextResponse.json(
      { error: 'Failed to fetch employee' },
      { status: 500 }
    )
  }
}

// PUT - Update an employee
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await currentUser()
    if (!user || !user.emailAddresses || user.emailAddresses.length === 0) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const { id } = await params

    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'Invalid employee ID' }, { status: 400 })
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

    // Check if employee ID already exists for another employee
    const existingEmployee = await collection.findOne({
      employeeId,
      _id: { $ne: new ObjectId(id) },
    })
    if (existingEmployee) {
      return NextResponse.json(
        { error: 'Employee ID already exists' },
        { status: 400 }
      )
    }

    const updateData = {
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
      position,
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
      updatedAt: new Date(),
    }

    const result = await collection.updateOne(
      { _id: new ObjectId(id) },
      { $set: updateData }
    )

    if (result.matchedCount === 0) {
      return NextResponse.json({ error: 'Employee not found' }, { status: 404 })
    }

    const updatedEmployee = await collection.findOne({ _id: new ObjectId(id) })

    return NextResponse.json({
      ...updatedEmployee,
      _id: updatedEmployee!._id.toString(),
    })
  } catch (error) {
    console.error('Error updating employee:', error)
    return NextResponse.json(
      { error: 'Failed to update employee' },
      { status: 500 }
    )
  }
}

// DELETE - Delete an employee
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await currentUser()
    if (!user || !user.emailAddresses || user.emailAddresses.length === 0) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const { id } = await params

    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'Invalid employee ID' }, { status: 400 })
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

    const result = await collection.deleteOne({ _id: new ObjectId(id) })

    if (result.deletedCount === 0) {
      return NextResponse.json({ error: 'Employee not found' }, { status: 404 })
    }

    return NextResponse.json({ message: 'Employee deleted successfully' })
  } catch (error) {
    console.error('Error deleting employee:', error)
    return NextResponse.json(
      { error: 'Failed to delete employee' },
      { status: 500 }
    )
  }
}

