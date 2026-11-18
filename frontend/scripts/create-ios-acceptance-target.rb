require 'xcodeproj'
require 'fileutils'
project_path, source_path, output_path = ARGV
raise 'Project, Swift source and output paths required' unless output_path
project = Xcodeproj::Project.open(project_path)
app = project.targets.find { |target| target.name == 'IntelliDeploy' }
raise 'Ordinary IntelliDeploy target missing' unless app
name = 'MobileAcceptance'
raise 'Refusing to overwrite an existing acceptance target' if project.targets.any? { |target| target.name == name }
target = project.new_target(:ui_test_bundle, name, :ios, '16.4')
reference = project.main_group.new_file(File.expand_path(source_path))
target.source_build_phase.add_file_reference(reference)
target.add_dependency(app)
target.build_configurations.each do |configuration|
  configuration.build_settings.merge!({
    'GENERATE_INFOPLIST_FILE' => 'YES', 'PRODUCT_NAME' => name, 'PRODUCT_BUNDLE_IDENTIFIER' => 'cn.elliotttzhang.mobile-acceptance',
    'SWIFT_VERSION' => '5.0', 'TARGETED_DEVICE_FAMILY' => '1,2',
    'TEST_TARGET_NAME' => app.name, 'CODE_SIGNING_ALLOWED' => 'NO',
  })
end
project.root_object.attributes['TargetAttributes'] ||= {}
project.root_object.attributes['TargetAttributes'][target.uuid] = {'TestTargetID' => app.uuid}
scheme = Xcodeproj::XCScheme.new
scheme.add_build_target(app)
scheme.add_build_target(target)
scheme.add_test_target(target)
scheme.test_action.build_configuration = 'Release'
scheme.save_as(project.path, name, true)
project.save
FileUtils.mkdir_p(output_path)
File.write(File.join(output_path, 'target.json'), '{"scheme":"MobileAcceptance","target":"IntelliDeploy","mode":"independent-ui-test-target"}')
